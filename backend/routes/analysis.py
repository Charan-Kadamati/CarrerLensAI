"""FastAPI routes for CareerLens AI health, extraction, analysis, and samples."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile, status
from fastapi.responses import JSONResponse

from data.skills_catalog import SAMPLE_JOBS, SAMPLE_RESUME_TEXT, SAMPLE_RESUME_TITLE
from schemas.analysis import (
    AnalysisMode,
    AnalysisResponse,
    AnalyzeTextRequest,
    ChatRequest,
    ChatResponse,
    CompareRolesRequest,
    CompareRolesResponse,
    ErrorDetail,
    ExtractResumeResponse,
    HealthResponse,
    SampleDataResponse,
    SampleJobDescription,
)
from services.analyzer import (
    ConsentRequiredError,
    LLMServiceError,
    analyze_resume_against_job,
    chat_with_ai_coach,
    compare_resume_across_roles,
)
from services.document_parser import (
    DocumentValidationError,
    extract_resume_from_bytes,
    get_max_file_size_bytes,
)
from services.llm_service import get_provider_capabilities

router = APIRouter()


def _error_response(
    *,
    status_code: int,
    code: str,
    message: str,
    fallback_available: bool = False,
    suggestion: str | None = None,
) -> JSONResponse:
    payload = ErrorDetail(
        code=code,
        message=message,
        fallback_available=fallback_available,
        suggestion=suggestion,
    )
    return JSONResponse(status_code=status_code, content={"detail": payload.model_dump()})


async def _read_upload_bounded(upload: UploadFile, max_bytes: int) -> bytes:
    """Read uploaded bytes up to max_bytes + 1 in memory to guard against oversized payloads."""
    chunks: list[bytes] = []
    total = 0
    chunk_size = 256 * 1024
    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        chunks.append(chunk)
        if total > max_bytes:
            break
    return b"".join(chunks)


@router.get("/health", response_model=HealthResponse, tags=["System"])
@router.get("/api/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Return service health and available analysis modes without exposing secrets."""
    caps = get_provider_capabilities()
    modes: list[AnalysisMode] = ["rule_based"]
    if caps.ai_available:
        modes.append("ai")
    return HealthResponse(
        status="ok",
        available_modes=modes,
        capabilities=caps,
        max_file_size_bytes=get_max_file_size_bytes(),
    )


@router.get("/api/sample", response_model=SampleDataResponse, tags=["Samples"])
def get_sample_data() -> SampleDataResponse:
    """Return synthetic sample resume and 5 preset job descriptions."""
    return SampleDataResponse(
        sample_resume_title=SAMPLE_RESUME_TITLE,
        sample_resume_text=SAMPLE_RESUME_TEXT,
        sample_jobs=[SampleJobDescription(**job) for job in SAMPLE_JOBS],
    )


@router.post("/api/extract-resume", response_model=ExtractResumeResponse, tags=["Documents"])
async def extract_resume(file: UploadFile = File(...)) -> ExtractResumeResponse | JSONResponse:
    """Extract and clean text from an uploaded PDF, DOCX, or TXT resume in memory."""
    max_bytes = get_max_file_size_bytes()
    data = await _read_upload_bounded(file, max_bytes)
    try:
        parsed = extract_resume_from_bytes(
            filename=file.filename,
            data=data,
            max_size_bytes=max_bytes,
        )
    except DocumentValidationError as exc:
        code_status = (
            status.HTTP_413_CONTENT_TOO_LARGE
            if exc.code == "FILE_TOO_LARGE"
            else status.HTTP_400_BAD_REQUEST
        )
        return _error_response(
            status_code=code_status,
            code=exc.code,
            message=exc.message,
            suggestion=exc.suggestion,
        )
    finally:
        await file.close()

    words = len(parsed.extracted_text.split())
    return ExtractResumeResponse(
        filename=parsed.filename,
        file_type=parsed.file_type,
        file_size_bytes=parsed.file_size_bytes,
        character_count=len(parsed.extracted_text),
        word_count=words,
        extracted_text=parsed.extracted_text,
        warnings=parsed.warnings,
    )


@router.post("/api/analyze", response_model=AnalysisResponse, tags=["Analysis"])
async def analyze_text(
    payload: AnalyzeTextRequest,
    x_api_key: Optional[str] = Header(default=None),
    x_gemini_api_key: Optional[str] = Header(default=None),
) -> AnalysisResponse | JSONResponse:
    """Analyze pasted/extracted resume text against a job description."""
    key_val = (
        payload.api_key.get_secret_value()
        if payload.api_key is not None
        else (x_api_key or x_gemini_api_key)
    )
    try:
        return await analyze_resume_against_job(
            resume_text=payload.resume_text,
            job_description=payload.job_description,
            job_title=payload.job_title,
            company_name=payload.company_name,
            mode=payload.mode,
            ai_consent=payload.ai_consent,
            api_key_override=key_val,
            provider_override=payload.provider,
            model_override=payload.model,
        )
    except ConsentRequiredError as exc:
        return _error_response(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="AI_CONSENT_REQUIRED",
            message=str(exc),
            fallback_available=True,
            suggestion="Check the AI consent box or run the analysis in Rule-Based Demo Mode.",
        )
    except LLMServiceError as exc:
        http_status = (
            status.HTTP_504_GATEWAY_TIMEOUT
            if exc.code == "LLM_TIMEOUT"
            else (
                status.HTTP_503_SERVICE_UNAVAILABLE
                if exc.code in {"AI_PROVIDER_UNAVAILABLE", "GEMINI_NOT_CONFIGURED", "ANTHROPIC_NOT_CONFIGURED", "OPENAI_NOT_CONFIGURED"}
                else status.HTTP_502_BAD_GATEWAY
            )
        )
        return _error_response(
            status_code=http_status,
            code=exc.code,
            message=exc.message,
            fallback_available=exc.fallback_available,
            suggestion="Switch to Rule-Based Demo Mode for instant deterministic analysis.",
        )


@router.post("/api/analyze-file", response_model=AnalysisResponse, tags=["Analysis"])
async def analyze_file(
    file: UploadFile = File(...),
    job_description: str = Form(..., min_length=30, max_length=25000),
    job_title: str = Form("Target Role", min_length=1, max_length=120),
    company_name: Optional[str] = Form(None, max_length=120),
    mode: AnalysisMode = Form("rule_based"),
    ai_consent: bool = Form(False),
    provider: Optional[str] = Form(None, max_length=40),
    model: Optional[str] = Form(None, max_length=120),
    x_api_key: Optional[str] = Header(default=None),
    x_gemini_api_key: Optional[str] = Header(default=None),
) -> AnalysisResponse | JSONResponse:
    """Extract resume text from an uploaded file and analyze it against a job description."""
    cleaned_jd = job_description.strip()
    if len(cleaned_jd) < 30:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Job description must contain at least 30 non-whitespace characters.",
        )

    max_bytes = get_max_file_size_bytes()
    data = await _read_upload_bounded(file, max_bytes)
    try:
        parsed = extract_resume_from_bytes(
            filename=file.filename,
            data=data,
            max_size_bytes=max_bytes,
        )
    except DocumentValidationError as exc:
        code_status = (
            status.HTTP_413_CONTENT_TOO_LARGE
            if exc.code == "FILE_TOO_LARGE"
            else status.HTTP_400_BAD_REQUEST
        )
        return _error_response(
            status_code=code_status,
            code=exc.code,
            message=exc.message,
            suggestion=exc.suggestion,
        )
    finally:
        await file.close()

    try:
        result = await analyze_resume_against_job(
            resume_text=parsed.extracted_text,
            job_description=cleaned_jd,
            job_title=job_title.strip() or "Target Role",
            company_name=(company_name.strip() or None) if company_name else None,
            mode=mode,
            ai_consent=ai_consent,
            api_key_override=(x_api_key or x_gemini_api_key),
            provider_override=provider,
            model_override=model,
        )
    except ConsentRequiredError as exc:
        return _error_response(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="AI_CONSENT_REQUIRED",
            message=str(exc),
            fallback_available=True,
            suggestion="Check the AI consent box or run in Rule-Based Demo Mode.",
        )
    except LLMServiceError as exc:
        http_status = (
            status.HTTP_504_GATEWAY_TIMEOUT
            if exc.code == "LLM_TIMEOUT"
            else (
                status.HTTP_503_SERVICE_UNAVAILABLE
                if exc.code in {"AI_PROVIDER_UNAVAILABLE", "GEMINI_NOT_CONFIGURED", "ANTHROPIC_NOT_CONFIGURED", "OPENAI_NOT_CONFIGURED"}
                else status.HTTP_502_BAD_GATEWAY
            )
        )
        return _error_response(
            status_code=http_status,
            code=exc.code,
            message=exc.message,
            fallback_available=exc.fallback_available,
            suggestion="Switch to Rule-Based Demo Mode for instant deterministic analysis.",
        )

    if parsed.warnings:
        result = result.model_copy(
            update={"limitations": list(result.limitations) + parsed.warnings}
        )
    return result


@router.post("/api/compare-roles", response_model=CompareRolesResponse, tags=["Analysis"])
async def compare_roles(
    payload: CompareRolesRequest,
    x_api_key: Optional[str] = Header(default=None),
    x_gemini_api_key: Optional[str] = Header(default=None),
) -> CompareRolesResponse | JSONResponse:
    """Compare one resume against 2 to 4 target job descriptions side by side."""
    key_val = (
        payload.api_key.get_secret_value()
        if payload.api_key is not None
        else (x_api_key or x_gemini_api_key)
    )
    try:
        return await compare_resume_across_roles(
            resume_text=payload.resume_text,
            targets=payload.targets,
            mode=payload.mode,
            ai_consent=payload.ai_consent,
            api_key_override=key_val,
            provider_override=payload.provider,
            model_override=payload.model,
        )
    except ConsentRequiredError as exc:
        return _error_response(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="AI_CONSENT_REQUIRED",
            message=str(exc),
            fallback_available=True,
            suggestion="Check the AI consent box or run comparison in Rule-Based Demo Mode.",
        )
    except LLMServiceError as exc:
        http_status = (
            status.HTTP_504_GATEWAY_TIMEOUT
            if exc.code == "LLM_TIMEOUT"
            else (
                status.HTTP_503_SERVICE_UNAVAILABLE
                if exc.code in {"AI_PROVIDER_UNAVAILABLE", "GEMINI_NOT_CONFIGURED", "ANTHROPIC_NOT_CONFIGURED", "OPENAI_NOT_CONFIGURED"}
                else status.HTTP_502_BAD_GATEWAY
            )
        )
        return _error_response(
            status_code=http_status,
            code=exc.code,
            message=exc.message,
            fallback_available=exc.fallback_available,
            suggestion="Switch to Rule-Based Demo Mode for instant multi-role comparison.",
        )


@router.post("/api/chat", response_model=ChatResponse, tags=["AI Chat"])
async def chat_with_model(
    payload: ChatRequest,
    x_api_key: Optional[str] = Header(default=None),
    x_gemini_api_key: Optional[str] = Header(default=None),
) -> ChatResponse | JSONResponse:
    """Chat interactively with Gemini, Claude, or OpenAI grounded in optional resume/JD context."""
    key_val = (
        payload.api_key.get_secret_value()
        if payload.api_key is not None
        else (x_api_key or x_gemini_api_key)
    )
    try:
        return await chat_with_ai_coach(
            messages=payload.messages,
            resume_text=payload.resume_text,
            job_description=payload.job_description,
            job_title=payload.job_title,
            analysis_context=payload.analysis_context,
            ai_consent=payload.ai_consent,
            api_key_override=key_val,
            provider_override=payload.provider,
            model_override=payload.model,
        )
    except ConsentRequiredError as exc:
        return _error_response(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="AI_CONSENT_REQUIRED",
            message=str(exc),
            fallback_available=False,
            suggestion="Please confirm the privacy consent checkbox before chatting with the AI model.",
        )
    except LLMServiceError as exc:
        http_status = (
            status.HTTP_504_GATEWAY_TIMEOUT
            if exc.code == "LLM_TIMEOUT"
            else (
                status.HTTP_503_SERVICE_UNAVAILABLE
                if exc.code in {"AI_PROVIDER_UNAVAILABLE", "GEMINI_NOT_CONFIGURED", "ANTHROPIC_NOT_CONFIGURED", "OPENAI_NOT_CONFIGURED"}
                else status.HTTP_502_BAD_GATEWAY
            )
        )
        return _error_response(
            status_code=http_status,
            code=exc.code,
            message=exc.message,
            fallback_available=False,
            suggestion="Verify your API key and selected model, then try again.",
        )
