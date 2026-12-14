"""Automated FastAPI endpoint and mocked LLM failure/success integration tests."""

from __future__ import annotations

import asyncio
from typing import Any

import httpx

from app import app
from schemas.analysis import (
    AnalysisResponse,
    JobRequirements,
    Recommendation,
    ResumeSummary,
    SkillCoverage,
    SkillMatch,
)
from services.llm_service import LLMServiceError, _parse_and_validate_ai_payload
from tests.conftest import build_docx_bytes, build_minimal_pdf_bytes


async def _request(method: str, path: str, **kwargs: Any) -> httpx.Response:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        return await client.request(method, path, **kwargs)


def request(method: str, path: str, **kwargs: Any) -> httpx.Response:
    """Synchronous wrapper around ASGI test requests."""
    return asyncio.run(_request(method, path, **kwargs))


def test_health_endpoint_does_not_expose_secrets(monkeypatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "none")
    monkeypatch.setenv("GEMINI_API_KEY", "super-secret-value")
    for path in ("/health", "/api/health"):
        resp = request("GET", path)
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "ok"
        assert "rule_based" in body["available_modes"]
        assert "super-secret-value" not in resp.text


def test_sample_endpoint() -> None:
    resp = request("GET", "/api/sample")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["sample_resume_text"]) > 100
    assert len(body["sample_jobs"]) == 5
    titles = {job["job_title"] for job in body["sample_jobs"]}
    assert {
        "AI Engineer",
        "Software Developer",
        "Data Analyst",
        "Backend Developer",
        "Machine Learning Engineer",
    } == titles


def test_extract_resume_endpoint_pdf_and_docx() -> None:
    pdf_bytes = build_minimal_pdf_bytes("Python FastAPI SQL PostgreSQL AI Intern B.Tech")
    resp_pdf = request(
        "POST",
        "/api/extract-resume",
        files={"file": ("candidate.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp_pdf.status_code == 200
    assert "FastAPI" in resp_pdf.json()["extracted_text"]

    docx_bytes = build_docx_bytes(["Python Developer with Docker, Git, and Pytest experience."])
    resp_docx = request(
        "POST",
        "/api/extract-resume",
        files={
            "file": (
                "candidate.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert resp_docx.status_code == 200
    assert "Docker" in resp_docx.json()["extracted_text"]


def test_extract_resume_rejects_oversized_and_invalid_type() -> None:
    bad_ext = request(
        "POST",
        "/api/extract-resume",
        files={"file": ("malware.sh", b"echo hello world " * 5, "text/plain")},
    )
    assert bad_ext.status_code == 400
    assert bad_ext.json()["detail"]["code"] == "UNSUPPORTED_FILE_TYPE"

    too_big = b"A" * (3 * 1024 * 1024 + 5)
    oversized = request(
        "POST",
        "/api/extract-resume",
        files={"file": ("huge.txt", too_big, "text/plain")},
    )
    assert oversized.status_code == 413
    assert oversized.json()["detail"]["code"] == "FILE_TOO_LARGE"


def test_analyze_text_rule_based_and_no_requirements() -> None:
    resp = request(
        "POST",
        "/api/analyze",
        json={
            "resume_text": "B.Tech CS. Skills: Python, SQL, FastAPI, Git. Built RAG Document Q&A app.",
            "job_description": "Required Skills: Python, SQL, FastAPI, Docker. Preferred: AWS.",
            "job_title": "AI Engineer",
            "mode": "rule_based",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["analysis_mode"] == "rule_based"
    assert data["skill_coverage"]["percentage"] == 75.0
    assert data["missing_skills"] == ["Docker"]

    # Job description with zero identifiable technical skills
    no_req_resp = request(
        "POST",
        "/api/analyze",
        json={
            "resume_text": "B.Tech CS. Skills: Python, SQL, FastAPI, Git. Built RAG Document Q&A app.",
            "job_description": "We are seeking a collaborative communicator to join our strategy group.",
            "job_title": "Generalist",
            "mode": "rule_based",
        },
    )
    assert no_req_resp.status_code == 200
    no_req_data = no_req_resp.json()
    assert no_req_data["skill_coverage"]["available"] is False
    assert no_req_data["skill_coverage"]["percentage"] is None


def test_analyze_file_endpoint_multipart() -> None:
    pdf_bytes = build_minimal_pdf_bytes("Python SQL FastAPI Git B.Tech CS AI Intern")
    resp = request(
        "POST",
        "/api/analyze-file",
        files={"file": ("resume.pdf", pdf_bytes, "application/pdf")},
        data={
            "job_description": "Required Skills: Python, SQL, FastAPI, Docker. Preferred: AWS.",
            "job_title": "AI Engineer",
            "mode": "rule_based",
            "ai_consent": "false",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["skill_coverage"]["matched_count"] == 3
    assert body["skill_coverage"]["required_count"] == 4


def test_ai_mode_requires_consent() -> None:
    resp = request(
        "POST",
        "/api/analyze",
        json={
            "resume_text": "Python FastAPI developer with PostgreSQL and Pytest experience.",
            "job_description": "Required Skills: Python, FastAPI, PostgreSQL, Docker.",
            "job_title": "Backend Developer",
            "mode": "ai",
            "ai_consent": False,
        },
    )
    assert resp.status_code == 400
    assert resp.json()["detail"]["code"] == "AI_CONSENT_REQUIRED"
    assert resp.json()["detail"]["fallback_available"] is True


def test_ai_mode_mocked_success_and_provider_failure(monkeypatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-2.5-flash")

    async def fake_gemini_success(prompt: str, model: str, timeout: float, **kwargs: Any):
        return (
            model,
            AnalysisResponse(
                analysis_mode="ai",
                provider="gemini",
                model=model,
                job_title="AI Engineer",
                resume_summary=ResumeSummary(
                    technical_skills=["py", "postgres"],
                    qualifications=["B.Tech CS"],
                    experience=["AI Intern"],
                    projects=["Doc Q&A"],
                ),
                job_requirements=JobRequirements(
                    required_skills=["Python", "PostgreSQL", "Docker"],
                    preferred_skills=["AWS"],
                ),
                skill_coverage=SkillCoverage(
                    percentage=0.0,  # Intentionally wrong; backend must recompute deterministically
                    available=True,
                    matched_count=0,
                    required_count=3,
                    formula="stub",
                ),
                matching_skills=[
                    SkillMatch(skill="Python", evidence="Python projects"),
                    SkillMatch(skill="PostgreSQL", evidence="Postgres DB"),
                ],
                missing_skills=["Docker"],
                recommendations=[
                    Recommendation(
                        skill="Docker",
                        priority="High",
                        action="Containerize the FastAPI service.",
                    )
                ],
            ),
        )

    monkeypatch.setattr("services.llm_service._call_gemini", fake_gemini_success)

    ok_resp = request(
        "POST",
        "/api/analyze",
        json={
            "resume_text": "B.Tech CS. Built Python and Postgres backend services.",
            "job_description": "Required Skills: Python, PostgreSQL, Docker. Preferred: AWS.",
            "job_title": "AI Engineer",
            "mode": "ai",
            "ai_consent": True,
        },
    )
    assert ok_resp.status_code == 200
    body = ok_resp.json()
    assert body["analysis_mode"] == "ai"
    # Normalized "py" -> "Python", "postgres" -> "PostgreSQL", recomputed coverage = 2/3 = 66.7%
    assert body["skill_coverage"]["matched_count"] == 2
    assert body["skill_coverage"]["required_count"] == 3
    assert body["skill_coverage"]["percentage"] == 66.7

    async def fake_gemini_timeout(prompt: str, model: str, timeout: float, **kwargs: Any):
        raise LLMServiceError("LLM_TIMEOUT", "Provider timed out.", fallback_available=True)

    monkeypatch.setattr("services.llm_service._call_gemini", fake_gemini_timeout)
    fail_resp = request(
        "POST",
        "/api/analyze",
        json={
            "resume_text": "B.Tech CS. Built Python and Postgres backend services.",
            "job_description": "Required Skills: Python, PostgreSQL, Docker.",
            "job_title": "AI Engineer",
            "mode": "ai",
            "ai_consent": True,
        },
    )
    assert fail_resp.status_code == 504
    assert fail_resp.json()["detail"]["code"] == "LLM_TIMEOUT"
    assert fail_resp.json()["detail"]["fallback_available"] is True


def test_malformed_llm_json_rejected_cleanly() -> None:
    try:
        _parse_and_validate_ai_payload(
            "{not valid json",
            provider="gemini",
            model="test-model",
            job_title="AI Engineer",
            company_name=None,
        )
        assert False, "Expected LLMServiceError for malformed JSON"
    except LLMServiceError as exc:
        assert exc.code == "MALFORMED_AI_JSON"
        assert exc.fallback_available is True


def test_compare_roles_endpoint_and_shared_gaps() -> None:
    resp = request(
        "POST",
        "/api/compare-roles",
        json={
            "resume_text": (
                "B.Tech Computer Science. Skills: Python, SQL, FastAPI, PostgreSQL, Git, Pytest. "
                "Built Document Q&A RAG system."
            ),
            "targets": [
                {
                    "job_title": "AI Engineer",
                    "job_description": "Required Skills: Python, SQL, FastAPI, RAG, Docker, CI/CD.",
                },
                {
                    "job_title": "Backend Developer",
                    "job_description": "Required Skills: Python, FastAPI, PostgreSQL, Redis, Docker, CI/CD.",
                },
            ],
            "mode": "rule_based",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["results"]) == 2
    assert body["best_fit_role"] == "AI Engineer"
    shared = {item["skill"]: item for item in body["shared_missing_skills"]}
    assert shared["Docker"]["role_count"] == 2
    assert shared["CI/CD"]["role_count"] == 2
    assert body["results"][0]["skill_categories"]["Python"] == "Programming Languages"


def test_compare_roles_requires_at_least_two_targets() -> None:
    resp = request(
        "POST",
        "/api/compare-roles",
        json={
            "resume_text": "Python FastAPI developer with SQL and Git experience.",
            "targets": [
                {
                    "job_title": "AI Engineer",
                    "job_description": "Required Skills: Python, SQL, FastAPI, Docker.",
                }
            ],
            "mode": "rule_based",
        },
    )
    assert resp.status_code == 422


def test_byok_session_api_key_and_chat_endpoint(monkeypatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "none")

    captured: dict[str, str] = {}

    async def fake_gemini_byok(
        prompt: str,
        model: str,
        timeout: float,
        *,
        api_key_override: str | None = None,
        structured: bool = True,
        system_instruction: str = "",
    ):
        captured["api_key"] = api_key_override or ""
        captured["model"] = model
        captured["prompt"] = prompt
        if structured:
            return (
                model,
                AnalysisResponse(
                    analysis_mode="ai",
                    provider="gemini",
                    model=model,
                    job_title="AI Engineer",
                    resume_summary=ResumeSummary(technical_skills=["Python", "FastAPI"]),
                    job_requirements=JobRequirements(required_skills=["Python", "FastAPI", "Docker"]),
                    skill_coverage=SkillCoverage(percentage=0.0, available=True, matched_count=0, required_count=3),
                    matching_skills=[SkillMatch(skill="Python", evidence="Python APIs")],
                    missing_skills=["Docker"],
                ),
            )
        return (model, "Focus on containerizing your FastAPI service with a multi-stage Dockerfile.")

    monkeypatch.setattr("services.llm_service._call_gemini", fake_gemini_byok)

    # 1. Analyze using session header key even when server LLM_PROVIDER=none
    analyze_resp = request(
        "POST",
        "/api/analyze",
        headers={"X-Gemini-Api-Key": "session-secret-key-123"},
        json={
            "resume_text": "Contact dev@example.com. Built Python and FastAPI services.",
            "job_description": "Required Skills: Python, FastAPI, Docker.",
            "job_title": "AI Engineer",
            "mode": "ai",
            "ai_consent": True,
            "model": "gemini-2.5-flash",
        },
    )
    assert analyze_resp.status_code == 200
    assert "session-secret-key-123" not in analyze_resp.text
    assert captured["api_key"] == "session-secret-key-123"
    assert captured["model"] == "gemini-2.5-flash"
    assert "dev@example.com" not in captured["prompt"]

    # 2. Chat without consent is rejected
    no_consent = request(
        "POST",
        "/api/chat",
        headers={"X-Gemini-Api-Key": "session-secret-key-123"},
        json={
            "messages": [{"role": "user", "content": "How should I learn Docker?"}],
            "resume_text": "Built Python and FastAPI services with Pytest.",
            "job_description": "Required Skills: Python, FastAPI, Docker.",
            "job_title": "AI Engineer",
            "ai_consent": False,
        },
    )
    assert no_consent.status_code == 400
    assert no_consent.json()["detail"]["code"] == "AI_CONSENT_REQUIRED"

    # 3. Chat with session key and consent succeeds and redacts PII
    chat_resp = request(
        "POST",
        "/api/chat",
        headers={"X-Gemini-Api-Key": "session-secret-key-123"},
        json={
            "messages": [{"role": "user", "content": "How should I learn Docker?"}],
            "resume_text": "Reach me at dev@example.com. Built Python and FastAPI services.",
            "job_description": "Required Skills: Python, FastAPI, Docker.",
            "job_title": "AI Engineer",
            "ai_consent": True,
            "model": "gemini-2.5-flash",
        },
    )
    assert chat_resp.status_code == 200
    assert "multi-stage Dockerfile" in chat_resp.json()["reply"]
    assert "dev@example.com" not in captured["prompt"]


def test_auto_detect_claude_and_openai_keys(monkeypatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "none")

    seen_calls: list[tuple[str, str, str]] = []

    async def fake_anthropic(
        prompt: str,
        model: str,
        timeout: float,
        *,
        api_key_override: str | None = None,
        structured: bool = True,
        system_instruction: str = "",
    ) -> str:
        seen_calls.append(("anthropic", model, api_key_override or ""))
        return "Add a measurable FastAPI benchmark bullet to your internship."

    async def fake_openai(
        prompt: str,
        model: str,
        timeout: float,
        *,
        api_key_override: str | None = None,
        base_url_override: str | None = None,
        structured: bool = True,
        system_instruction: str = "",
    ) -> str:
        seen_calls.append(("openai", model, api_key_override or ""))
        return "Practice containerizing FastAPI with multi-stage builds."

    monkeypatch.setattr("services.llm_service._call_anthropic", fake_anthropic)
    monkeypatch.setattr("services.llm_service._call_openai", fake_openai)

    claude_resp = request(
        "POST",
        "/api/chat",
        headers={"X-Api-Key": "sk-ant-api03-mock-key"},
        json={
            "messages": [{"role": "user", "content": "How can I improve my resume?"}],
            "ai_consent": True,
        },
    )
    assert claude_resp.status_code == 200
    assert claude_resp.json()["provider"] == "anthropic"
    assert claude_resp.json()["model"] == "claude-haiku-5-5"

    openai_resp = request(
        "POST",
        "/api/chat",
        headers={"X-Api-Key": "sk-proj-mock-openai-key"},
        json={
            "messages": [{"role": "user", "content": "What should I study first?"}],
            "ai_consent": True,
        },
    )
    assert openai_resp.status_code == 200
    assert openai_resp.json()["provider"] == "openai"
    assert openai_resp.json()["model"] == "gpt-5.4-mini"

    assert seen_calls == [
        ("anthropic", "claude-haiku-5-5", "sk-ant-api03-mock-key"),
        ("openai", "gpt-5.4-mini", "sk-proj-mock-openai-key"),
    ]


def test_gemini_503_triggers_fallback_model(monkeypatch) -> None:
    import types as py_types
    from services.llm_service import _call_gemini

    attempted_models: list[str] = []

    class FakeModels:
        def generate_content(self, model: str, contents: str, config: Any):
            attempted_models.append(model)
            if model == "gemini-3.8-flash":
                raise RuntimeError("503 UNAVAILABLE: This model is currently experiencing high demand.")
            return py_types.SimpleNamespace(text="Fallback reply succeeded", parsed=None)

    class FakeClient:
        def __init__(self, api_key: str) -> None:
            self.models = FakeModels()

    monkeypatch.setattr("google.genai.Client", FakeClient)

    used_model, reply = asyncio.run(
        _call_gemini(
            "Hello",
            "gemini-3.8-flash",
            10.0,
            api_key_override="AIzaTestFallbackKey",
            structured=False,
        )
    )
    assert attempted_models[0] == "gemini-3.8-flash"
    assert used_model == "gemini-2.5-flash"
    assert reply == "Fallback reply succeeded"
