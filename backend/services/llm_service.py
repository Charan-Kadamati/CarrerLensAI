"""Configurable multi-provider LLM adapter (Google Gemini, Anthropic Claude, OpenAI)."""

from __future__ import annotations

import asyncio
import json
import os
from typing import Any, Final

import httpx
from pydantic import ValidationError

from prompts.templates import (
    CHAT_SYSTEM_INSTRUCTIONS,
    SYSTEM_INSTRUCTIONS,
    build_chat_context_prompt,
    build_unified_analysis_prompt,
)
from schemas.analysis import (
    AnalysisResponse,
    ChatMessage,
    ChatResponse,
    FastLLMAnalysisOutput,
    LLMAnalysisOutput,
    PreferredSkillMatch,
    ProviderCapabilities,
    SkillCoverage,
    SkillMatch,
)
from services.skill_extractor import (
    extract_job_requirements,
    extract_resume_information,
    redact_pii_for_llm,
)
from services.skill_matcher import (
    calculate_skill_coverage,
    deduplicate_normalized_skills,
    get_skill_categories_map,
)

FAST_DEFAULT_MODELS: Final[dict[str, str]] = {
    "gemini": "gemini-2.5-flash",
    "anthropic": "claude-haiku-5-5",
    "openai": "gpt-5.4-mini",
}

GEMINI_FALLBACK_CHAIN: Final[tuple[str, ...]] = (
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
)

_CLIENT_BY_LOOP: dict[int, httpx.AsyncClient] = {}
_GEMINI_CLIENTS: dict[tuple[int, str], Any] = {}


def _get_gemini_client(genai_mod: Any, api_key: str) -> Any:
    """Reuse a persistent Google GenAI client per active Client class and API key."""
    cache_key = (id(genai_mod.Client), api_key)
    client = _GEMINI_CLIENTS.get(cache_key)
    if client is None:
        if len(_GEMINI_CLIENTS) >= 16:
            _GEMINI_CLIENTS.clear()
        client = genai_mod.Client(api_key=api_key)
        _GEMINI_CLIENTS[cache_key] = client
    return client


def _get_shared_http_client(timeout_seconds: float) -> httpx.AsyncClient:
    """Reuse a persistent connection-pooled httpx.AsyncClient bound safely to the active event loop."""
    loop = asyncio.get_running_loop()
    loop_id = id(loop)
    client = _CLIENT_BY_LOOP.get(loop_id)
    if client is None or client.is_closed:
        client = httpx.AsyncClient(
            timeout=timeout_seconds,
            limits=httpx.Limits(max_keepalive_connections=10, max_connections=20),
        )
        _CLIENT_BY_LOOP[loop_id] = client
    return client


class LLMServiceError(RuntimeError):
    """Controlled error raised when external AI generation fails or is unavailable."""

    def __init__(self, code: str, message: str, fallback_available: bool = True) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.fallback_available = fallback_available


def _get_timeout_seconds() -> float:
    raw = os.getenv("LLM_TIMEOUT_SECONDS", "30").strip()
    try:
        val = float(raw)
        return val if 5.0 <= val <= 120.0 else 30.0
    except ValueError:
        return 30.0


def detect_provider_from_api_key(
    api_key: str,
    provider_override: str | None = None,
    model_override: str | None = None,
) -> tuple[str, str]:
    """
    Detect provider from API key prefix and pick that provider's fast default model.

    Prefixes:
    - AIza... -> gemini (gemini-3.8-flash)
    - sk-ant-... -> anthropic (claude-haiku-5-5)
    - sk-... -> openai (gpt-5.4-mini)
    """
    explicit_provider = (provider_override or "").strip().lower()
    key = api_key.strip()

    if explicit_provider in {"gemini", "anthropic", "openai", "openai_compatible"}:
        provider = explicit_provider
    elif key.startswith("AIza"):
        provider = "gemini"
    elif key.startswith("sk-ant-"):
        provider = "anthropic"
    elif key.startswith("sk-"):
        provider = "openai"
    else:
        provider = "gemini"

    chosen_model = (model_override or "").strip()
    if not chosen_model:
        chosen_model = FAST_DEFAULT_MODELS.get(provider, "")
    return provider, chosen_model


def get_provider_capabilities() -> ProviderCapabilities:
    """Inspect server environment configuration safely without leaking any credentials."""
    provider = os.getenv("LLM_PROVIDER", "none").strip().lower() or "none"

    if provider == "none":
        return ProviderCapabilities(
            rule_based_available=True,
            ai_available=False,
            configured_provider="none",
            configured_model=None,
            ai_disabled_reason=(
                "No server API key configured (LLM_PROVIDER=none). Use Demo Mode or enter your own API key in AI Mode / AI Bubble."
            ),
        )

    if provider == "gemini":
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        model = os.getenv("GEMINI_MODEL", "").strip()
        if not api_key:
            return ProviderCapabilities(
                rule_based_available=True,
                ai_available=False,
                configured_provider="gemini",
                configured_model=model or None,
                ai_disabled_reason="GEMINI_API_KEY is not configured on the server.",
            )
        if not model:
            return ProviderCapabilities(
                rule_based_available=True,
                ai_available=False,
                configured_provider="gemini",
                configured_model=None,
                ai_disabled_reason="GEMINI_MODEL is not configured on the server.",
            )
        return ProviderCapabilities(
            rule_based_available=True,
            ai_available=True,
            configured_provider="gemini",
            configured_model=model,
            ai_disabled_reason=None,
        )

    if provider in {"anthropic", "openai"}:
        env_key_name = "ANTHROPIC_API_KEY" if provider == "anthropic" else "OPENAI_API_KEY"
        env_model_name = "ANTHROPIC_MODEL" if provider == "anthropic" else "OPENAI_MODEL"
        api_key = os.getenv(env_key_name, "").strip()
        model = os.getenv(env_model_name, "").strip() or FAST_DEFAULT_MODELS[provider]
        if not api_key:
            return ProviderCapabilities(
                rule_based_available=True,
                ai_available=False,
                configured_provider=provider,
                configured_model=model,
                ai_disabled_reason=f"{env_key_name} is not configured on the server.",
            )
        return ProviderCapabilities(
            rule_based_available=True,
            ai_available=True,
            configured_provider=provider,
            configured_model=model,
            ai_disabled_reason=None,
        )

    if provider == "openai_compatible":
        base_url = os.getenv("OPENAI_COMPAT_BASE_URL", "").strip()
        api_key = os.getenv("OPENAI_COMPAT_API_KEY", "").strip()
        model = os.getenv("OPENAI_COMPAT_MODEL", "").strip()
        if not (base_url and api_key and model):
            return ProviderCapabilities(
                rule_based_available=True,
                ai_available=False,
                configured_provider="openai_compatible",
                configured_model=model or None,
                ai_disabled_reason=(
                    "OPENAI_COMPAT_BASE_URL, OPENAI_COMPAT_API_KEY, and OPENAI_COMPAT_MODEL must all be set."
                ),
            )
        return ProviderCapabilities(
            rule_based_available=True,
            ai_available=True,
            configured_provider="openai_compatible",
            configured_model=model,
            ai_disabled_reason=None,
        )

    return ProviderCapabilities(
        rule_based_available=True,
        ai_available=False,
        configured_provider=provider,
        configured_model=None,
        ai_disabled_reason=f"Unsupported LLM_PROVIDER '{provider}'.",
    )


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def _parse_and_validate_ai_payload(
    raw_json_or_obj: Any,
    *,
    provider: str,
    model: str,
    job_title: str,
    company_name: str | None,
) -> AnalysisResponse:
    """Validate AI output with Pydantic and enforce deterministic skill coverage calculation."""
    try:
        if isinstance(raw_json_or_obj, AnalysisResponse):
            parsed = raw_json_or_obj
        elif isinstance(raw_json_or_obj, (LLMAnalysisOutput, FastLLMAnalysisOutput)):
            dumped = raw_json_or_obj.model_dump()
            dumped.setdefault("job_title", job_title)
            dumped.setdefault("company_name", company_name)
            dumped.setdefault("analysis_mode", "ai")
            dumped.setdefault("provider", provider)
            dumped.setdefault("skill_coverage", SkillCoverage().model_dump())
            parsed = AnalysisResponse.model_validate(dumped)
        elif isinstance(raw_json_or_obj, dict):
            dumped = dict(raw_json_or_obj)
            dumped.setdefault("job_title", job_title)
            dumped.setdefault("company_name", company_name)
            dumped.setdefault("analysis_mode", "ai")
            dumped.setdefault("provider", provider)
            dumped.setdefault("skill_coverage", SkillCoverage().model_dump())
            parsed = AnalysisResponse.model_validate(dumped)
        elif isinstance(raw_json_or_obj, str):
            cleaned = _strip_json_fences(raw_json_or_obj)
            data = json.loads(cleaned)
            if isinstance(data, dict):
                data.setdefault("job_title", job_title)
                data.setdefault("company_name", company_name)
                data.setdefault("analysis_mode", "ai")
                data.setdefault("provider", provider)
                data.setdefault("skill_coverage", SkillCoverage().model_dump())
            parsed = AnalysisResponse.model_validate(data)
        else:
            raise LLMServiceError(
                code="INVALID_AI_RESPONSE_TYPE",
                message="AI provider returned an unexpected response format.",
                fallback_available=True,
            )
    except json.JSONDecodeError as exc:
        raise LLMServiceError(
            code="MALFORMED_AI_JSON",
            message="The AI provider returned malformed JSON that could not be parsed.",
            fallback_available=True,
        ) from exc
    except ValidationError as exc:
        raise LLMServiceError(
            code="INVALID_AI_SCHEMA",
            message=f"The AI provider response failed structured schema validation ({len(exc.errors())} issue(s)).",
            fallback_available=True,
        ) from exc

    norm_resume_skills = deduplicate_normalized_skills(parsed.resume_summary.technical_skills)
    norm_required_skills = deduplicate_normalized_skills(parsed.job_requirements.required_skills)
    norm_preferred_skills = [
        s
        for s in deduplicate_normalized_skills(parsed.job_requirements.preferred_skills)
        if s.lower() not in {r.lower() for r in norm_required_skills}
    ]

    coverage, matched_required, missing_required = calculate_skill_coverage(
        norm_resume_skills,
        norm_required_skills,
    )

    resume_skill_set = {s.lower() for s in norm_resume_skills}
    missing_preferred = [
        s for s in norm_preferred_skills if s.lower() not in resume_skill_set
    ]
    ai_pref_by_skill = {p.skill.lower(): p for p in parsed.preferred_skill_matches}
    normalized_pref_matches: list[PreferredSkillMatch] = []
    for skill in norm_preferred_skills:
        if skill.lower() in resume_skill_set:
            existing_pref = ai_pref_by_skill.get(skill.lower())
            normalized_pref_matches.append(
                existing_pref.model_copy(update={"skill": skill})
                if existing_pref
                else PreferredSkillMatch(
                    skill=skill,
                    evidence="Identified in candidate resume summary.",
                )
            )

    ai_match_by_skill = {m.skill.lower(): m for m in parsed.matching_skills}
    normalized_matches: list[SkillMatch] = []
    for skill in matched_required:
        existing = ai_match_by_skill.get(skill.lower())
        if existing:
            normalized_matches.append(existing.model_copy(update={"skill": skill}))
        else:
            normalized_matches.append(
                SkillMatch(
                    skill=skill,
                    evidence="Identified in candidate resume summary.",
                    matched_via=None,
                )
            )

    limitations = list(parsed.limitations)
    coverage_note = (
        "Skill Coverage is calculated deterministically from normalized required skills and is NOT an official ATS score."
    )
    if coverage_note not in limitations:
        limitations.append(coverage_note)

    return parsed.model_copy(
        update={
            "analysis_mode": "ai",
            "provider": provider,
            "model": model,
            "job_title": job_title,
            "company_name": company_name,
            "resume_summary": parsed.resume_summary.model_copy(
                update={"technical_skills": norm_resume_skills}
            ),
            "job_requirements": parsed.job_requirements.model_copy(
                update={
                    "required_skills": norm_required_skills,
                    "preferred_skills": norm_preferred_skills,
                }
            ),
            "skill_coverage": coverage,
            "matching_skills": normalized_matches,
            "missing_skills": missing_required,
            "preferred_skill_matches": normalized_pref_matches,
            "missing_preferred_skills": missing_preferred,
            "skill_categories": get_skill_categories_map(
                norm_resume_skills + norm_required_skills + norm_preferred_skills
            ),
            "limitations": limitations,
            "privacy_notice": (
                "Direct personal identifiers were redacted before sending text to the selected AI provider. "
                "Documents and session keys are processed in memory and never stored."
            ),
        }
    )


async def _call_gemini(
    prompt: str,
    model: str,
    timeout_seconds: float,
    *,
    api_key_override: str | None = None,
    structured: bool = True,
    system_instruction: str = SYSTEM_INSTRUCTIONS,
) -> Any:
    try:
        from google import genai
        from google.genai import types
    except ImportError as exc:
        raise LLMServiceError(
            code="GEMINI_SDK_MISSING",
            message="The google-genai SDK is not installed on the server.",
            fallback_available=True,
        ) from exc

    api_key = (api_key_override or os.getenv("GEMINI_API_KEY", "")).strip()
    if not api_key:
        raise LLMServiceError(
            code="GEMINI_NOT_CONFIGURED",
            message="Gemini API key is missing.",
            fallback_available=True,
        )

    def _build_config(target_model: str, *, disable_thinking: bool) -> Any:
        thinking_cfg = (
            types.ThinkingConfig(thinking_budget=0)
            if disable_thinking and ("2.5" in target_model or "3." in target_model)
            else None
        )
        if structured:
            return types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=FastLLMAnalysisOutput,
                temperature=0.1,
                max_output_tokens=2048,
                thinking_config=thinking_cfg,
            )
        return types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.25,
            max_output_tokens=700,
            thinking_config=thinking_cfg,
        )

    async def _invoke_once(target_model: str, *, disable_thinking: bool) -> Any:
        client = _get_gemini_client(genai, api_key)
        config = _build_config(target_model, disable_thinking=disable_thinking)
        aio_models = getattr(getattr(client, "aio", None), "models", None)
        if aio_models is not None:
            response = await aio_models.generate_content(
                model=target_model,
                contents=prompt,
                config=config,
            )
        else:
            response = await asyncio.to_thread(
                client.models.generate_content,
                model=target_model,
                contents=prompt,
                config=config,
            )
        if structured and getattr(response, "parsed", None) is not None:
            return target_model, response.parsed
        if getattr(response, "text", None):
            return target_model, response.text
        raise LLMServiceError(
            code="EMPTY_AI_RESPONSE",
            message="Gemini returned an empty response.",
            fallback_available=True,
        )

    candidate_models = [model] + [m for m in GEMINI_FALLBACK_CHAIN if m != model]

    def _is_retryable_or_unavailable(exc: Exception) -> bool:
        msg = str(exc).lower()
        return any(
            token in msg
            for token in (
                "503",
                "unavailable",
                "high demand",
                "overloaded",
                "429",
                "resource_exhausted",
                "404",
                "not found",
            )
        )

    last_exc: Exception | None = None
    try:
        for idx, candidate in enumerate(candidate_models):
            has_next = idx < len(candidate_models) - 1
            attempt_timeout = min(timeout_seconds, 18.0) if has_next else timeout_seconds
            try:
                try:
                    return await asyncio.wait_for(
                        _invoke_once(candidate, disable_thinking=True),
                        timeout=attempt_timeout,
                    )
                except Exception as inner_exc:
                    if "thinking" in str(inner_exc).lower():
                        return await asyncio.wait_for(
                            _invoke_once(candidate, disable_thinking=False),
                            timeout=attempt_timeout,
                        )
                    raise
            except asyncio.TimeoutError as exc:
                last_exc = exc
                if has_next:
                    continue
                raise
            except LLMServiceError:
                raise
            except Exception as exc:
                last_exc = exc
                if has_next and _is_retryable_or_unavailable(exc):
                    continue
                raise
        assert last_exc is not None
        raise last_exc
    except asyncio.TimeoutError as exc:
        raise LLMServiceError(
            code="LLM_TIMEOUT",
            message=f"Gemini request timed out after {int(timeout_seconds)} seconds.",
            fallback_available=True,
        ) from exc
    except LLMServiceError:
        raise
    except Exception as exc:
        raw_msg = getattr(exc, "message", None) or str(exc)
        if isinstance(raw_msg, dict):
            raw_msg = raw_msg.get("error", {}).get("message") or str(raw_msg)
        clean_detail = str(raw_msg).strip()
        if "high demand" in clean_detail.lower() or "503" in clean_detail:
            clean_detail = "Gemini servers are temporarily experiencing high demand (503). Please retry in a few seconds or try another provider key."
        else:
            clean_detail = clean_detail[:180] if clean_detail else type(exc).__name__
        if api_key and api_key in clean_detail:
            clean_detail = type(exc).__name__
        raise LLMServiceError(
            code="LLM_PROVIDER_ERROR",
            message=f"Gemini API request failed: {clean_detail}",
            fallback_available=True,
        ) from exc


async def _call_anthropic(
    prompt: str,
    model: str,
    timeout_seconds: float,
    *,
    api_key_override: str | None = None,
    structured: bool = True,
    system_instruction: str = SYSTEM_INSTRUCTIONS,
) -> str:
    api_key = (api_key_override or os.getenv("ANTHROPIC_API_KEY", "")).strip()
    if not api_key:
        raise LLMServiceError(
            code="ANTHROPIC_NOT_CONFIGURED",
            message="Anthropic API key is missing.",
            fallback_available=True,
        )

    sys_text = system_instruction
    if structured:
        schema_hint = json.dumps(FastLLMAnalysisOutput.model_json_schema(), separators=(",", ":"))
        sys_text = (
            f"{system_instruction}\n\n"
            f"Return ONLY valid raw JSON (no markdown fences) matching this JSON Schema:\n{schema_hint}"
        )

    payload = {
        "model": model,
        "max_tokens": 1536 if structured else 700,
        "temperature": 0.1 if structured else 0.25,
        "system": sys_text,
        "messages": [{"role": "user", "content": prompt}],
    }
    client = _get_shared_http_client(timeout_seconds)

    async def _post(target_model: str) -> str:
        body = {**payload, "model": target_model}
        resp = await client.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json=body,
            timeout=timeout_seconds,
        )
        if resp.status_code == 404 and target_model == FAST_DEFAULT_MODELS["anthropic"]:
            return await _post("claude-haiku-4-5")
        if resp.status_code >= 400:
            raise LLMServiceError(
                code="LLM_HTTP_ERROR",
                message=f"Anthropic API returned HTTP {resp.status_code}. Check your Claude API key and model.",
                fallback_available=True,
            )
        data = resp.json()
        blocks = data.get("content") or []
        text_parts = [b.get("text", "") for b in blocks if b.get("type") == "text"]
        combined = "\n".join(text_parts).strip()
        if not combined:
            raise LLMServiceError(
                code="EMPTY_AI_RESPONSE",
                message="Claude returned an empty response.",
                fallback_available=True,
            )
        return combined

    try:
        return await _post(model)
    except httpx.TimeoutException as exc:
        raise LLMServiceError(
            code="LLM_TIMEOUT",
            message=f"Claude request timed out after {int(timeout_seconds)} seconds.",
            fallback_available=True,
        ) from exc
    except LLMServiceError:
        raise
    except Exception as exc:
        raise LLMServiceError(
            code="LLM_PROVIDER_ERROR",
            message=f"Claude API request failed ({type(exc).__name__}).",
            fallback_available=True,
        ) from exc


async def _call_openai(
    prompt: str,
    model: str,
    timeout_seconds: float,
    *,
    api_key_override: str | None = None,
    base_url_override: str | None = None,
    structured: bool = True,
    system_instruction: str = SYSTEM_INSTRUCTIONS,
) -> str:
    base_url = (
        base_url_override
        or os.getenv("OPENAI_COMPAT_BASE_URL", "")
        or "https://api.openai.com/v1"
    ).strip().rstrip("/")
    api_key = (
        api_key_override
        or os.getenv("OPENAI_API_KEY", "")
        or os.getenv("OPENAI_COMPAT_API_KEY", "")
    ).strip()
    if not api_key:
        raise LLMServiceError(
            code="OPENAI_NOT_CONFIGURED",
            message="OpenAI API key is missing.",
            fallback_available=True,
        )

    sys_text = system_instruction
    if structured:
        schema_hint = json.dumps(FastLLMAnalysisOutput.model_json_schema(), separators=(",", ":"))
        sys_text = f"{system_instruction}\n\nReturn valid JSON matching this JSON Schema:\n{schema_hint}"

    payload: dict[str, Any] = {
        "model": model,
        "temperature": 0.1 if structured else 0.25,
        "max_completion_tokens": 1536 if structured else 700,
        "messages": [
            {"role": "system", "content": sys_text},
            {"role": "user", "content": prompt},
        ],
    }
    if structured:
        payload["response_format"] = {"type": "json_object"}

    client = _get_shared_http_client(timeout_seconds)

    async def _post(target_model: str) -> str:
        body = {**payload, "model": target_model}
        resp = await client.post(
            f"{base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json=body,
            timeout=timeout_seconds,
        )
        if resp.status_code == 404 and target_model == FAST_DEFAULT_MODELS["openai"]:
            return await _post("gpt-5-mini")
        if resp.status_code == 404 and target_model == "gpt-5-mini":
            return await _post("gpt-4o-mini")
        if resp.status_code >= 400:
            raise LLMServiceError(
                code="LLM_HTTP_ERROR",
                message=f"OpenAI API returned HTTP {resp.status_code}. Check your ChatGPT API key and model.",
                fallback_available=True,
            )
        data = resp.json()
        choices = data.get("choices") or []
        content = (choices[0].get("message", {}).get("content", "") if choices else "").strip()
        if not content:
            raise LLMServiceError(
                code="EMPTY_AI_RESPONSE",
                message="OpenAI returned an empty response.",
                fallback_available=True,
            )
        return content

    try:
        return await _post(model)
    except httpx.TimeoutException as exc:
        raise LLMServiceError(
            code="LLM_TIMEOUT",
            message=f"OpenAI request timed out after {int(timeout_seconds)} seconds.",
            fallback_available=True,
        ) from exc
    except LLMServiceError:
        raise
    except Exception as exc:
        raise LLMServiceError(
            code="LLM_PROVIDER_ERROR",
            message=f"OpenAI API request failed ({type(exc).__name__}).",
            fallback_available=True,
        ) from exc


async def _call_openai_compatible(prompt: str, model: str, timeout_seconds: float) -> str:
    return await _call_openai(prompt, model, timeout_seconds, structured=True)


def _resolve_provider_and_model(
    *,
    api_key_override: str | None,
    provider_override: str | None,
    model_override: str | None,
) -> tuple[str, str, str | None]:
    session_key = (api_key_override or "").strip()
    if session_key:
        provider, model = detect_provider_from_api_key(
            session_key,
            provider_override=provider_override,
            model_override=model_override,
        )
        if not model:
            raise LLMServiceError(
                code="AI_MODEL_REQUIRED",
                message="Please specify a model identifier for the selected provider.",
                fallback_available=True,
            )
        return provider, model, session_key

    caps = get_provider_capabilities()
    if not caps.ai_available or not caps.configured_model:
        raise LLMServiceError(
            code="AI_PROVIDER_UNAVAILABLE",
            message=(
                caps.ai_disabled_reason
                or "Enter an API key (Gemini, Claude, or OpenAI) to use AI mode."
            ),
            fallback_available=True,
        )
    model = (model_override or "").strip() or caps.configured_model
    return caps.configured_provider, model, None


async def run_llm_analysis(
    *,
    resume_text: str,
    job_description: str,
    job_title: str,
    company_name: str | None = None,
    api_key_override: str | None = None,
    provider_override: str | None = None,
    model_override: str | None = None,
) -> AnalysisResponse:
    """Execute grounded structured AI analysis using auto-detected or server provider."""
    provider, model, session_key = _resolve_provider_and_model(
        api_key_override=api_key_override,
        provider_override=provider_override,
        model_override=model_override,
    )

    safe_resume = redact_pii_for_llm(resume_text)[:9000]
    safe_jd = redact_pii_for_llm(job_description)[:6000]

    resume_baseline = extract_resume_information(safe_resume)
    job_baseline = extract_job_requirements(safe_jd)

    deterministic_context = {
        "resume_skills_detected": [hit.canonical for hit in resume_baseline.skills],
        "resume_qualifications_detected": resume_baseline.qualifications,
        "job_required_skills_detected": job_baseline.required_skills,
        "job_preferred_skills_detected": job_baseline.preferred_skills,
    }

    prompt = build_unified_analysis_prompt(
        resume_text=safe_resume,
        job_description=safe_jd,
        job_title=job_title,
        company_name=company_name,
        deterministic_context=deterministic_context,
    )

    timeout_seconds = _get_timeout_seconds()

    if provider == "gemini":
        used_model, raw_output = await _call_gemini(
            prompt,
            model,
            timeout_seconds,
            api_key_override=session_key,
            structured=True,
            system_instruction=SYSTEM_INSTRUCTIONS,
        )
        model = used_model
    elif provider == "anthropic":
        raw_output = await _call_anthropic(
            prompt,
            model,
            timeout_seconds,
            api_key_override=session_key,
            structured=True,
            system_instruction=SYSTEM_INSTRUCTIONS,
        )
    elif provider == "openai":
        raw_output = await _call_openai(
            prompt,
            model,
            timeout_seconds,
            api_key_override=session_key,
            base_url_override="https://api.openai.com/v1",
            structured=True,
            system_instruction=SYSTEM_INSTRUCTIONS,
        )
    elif provider == "openai_compatible":
        raw_output = await _call_openai_compatible(prompt, model, timeout_seconds)
    else:
        raise LLMServiceError(
            code="UNSUPPORTED_PROVIDER",
            message=f"Unsupported provider '{provider}'.",
            fallback_available=True,
        )

    return _parse_and_validate_ai_payload(
        raw_output,
        provider=provider,
        model=model,
        job_title=job_title,
        company_name=company_name,
    )


async def run_llm_chat(
    *,
    messages: list[ChatMessage],
    resume_text: str,
    job_description: str,
    job_title: str,
    analysis_context: dict[str, Any] | None = None,
    api_key_override: str | None = None,
    provider_override: str | None = None,
    model_override: str | None = None,
) -> ChatResponse:
    """Fast multi-turn AI coaching chat auto-routing across Gemini, Claude, or OpenAI."""
    provider, model, session_key = _resolve_provider_and_model(
        api_key_override=api_key_override,
        provider_override=provider_override,
        model_override=model_override,
    )

    # Keep chat payload compact for rapid responses
    safe_resume = (
        redact_pii_for_llm(resume_text)[:7000]
        if resume_text.strip()
        else "No resume provided yet."
    )
    safe_jd = (
        redact_pii_for_llm(job_description)[:4500]
        if job_description.strip()
        else "No job description provided yet."
    )
    prompt = build_chat_context_prompt(
        resume_text=safe_resume,
        job_description=safe_jd,
        job_title=job_title,
        analysis_context=analysis_context,
        messages=[{"role": m.role, "content": m.content} for m in messages],
    )
    timeout_seconds = _get_timeout_seconds()

    if provider == "gemini":
        used_model, reply = await _call_gemini(
            prompt,
            model,
            timeout_seconds,
            api_key_override=session_key,
            structured=False,
            system_instruction=CHAT_SYSTEM_INSTRUCTIONS,
        )
        return ChatResponse(reply=str(reply).strip(), provider=provider, model=used_model)

    if provider == "anthropic":
        reply = await _call_anthropic(
            prompt,
            model,
            timeout_seconds,
            api_key_override=session_key,
            structured=False,
            system_instruction=CHAT_SYSTEM_INSTRUCTIONS,
        )
        return ChatResponse(reply=reply.strip(), provider=provider, model=model)

    if provider in {"openai", "openai_compatible"}:
        base_url = "https://api.openai.com/v1" if provider == "openai" else None
        reply = await _call_openai(
            prompt,
            model,
            timeout_seconds,
            api_key_override=session_key,
            base_url_override=base_url,
            structured=False,
            system_instruction=CHAT_SYSTEM_INSTRUCTIONS,
        )
        return ChatResponse(reply=reply.strip(), provider=provider, model=model)

    raise LLMServiceError(
        code="UNSUPPORTED_PROVIDER",
        message=f"Unsupported provider '{provider}'.",
        fallback_available=False,
    )
