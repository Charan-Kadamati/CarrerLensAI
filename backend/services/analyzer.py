"""High-level analysis orchestrator shared by FastAPI routes and Streamlit."""

from __future__ import annotations

import asyncio
from typing import Any

from schemas.analysis import (
    AnalysisMode,
    AnalysisResponse,
    ChatMessage,
    ChatResponse,
    CompareRolesResponse,
    CompareRoleTarget,
    SharedMissingSkill,
)
from services.document_parser import clean_extracted_text
from services.llm_service import LLMServiceError, run_llm_analysis, run_llm_chat
from services.skill_matcher import get_skill_categories_map, run_rule_based_analysis


class ConsentRequiredError(ValueError):
    """Raised when AI mode is requested without explicit user consent."""

    def __init__(self) -> None:
        super().__init__(
            "Explicit user consent is required before sending resume content to an external AI provider."
        )


async def analyze_resume_against_job(
    *,
    resume_text: str,
    job_description: str,
    job_title: str = "Target Role",
    company_name: str | None = None,
    mode: AnalysisMode = "rule_based",
    ai_consent: bool = False,
    api_key_override: str | None = None,
    provider_override: str | None = None,
    model_override: str | None = None,
) -> AnalysisResponse:
    """
    Orchestrate the CareerLens AI analysis pipeline:
    preprocess -> extract -> compare -> coverage -> recommendations -> validated schema.
    """
    cleaned_resume, resume_warnings = clean_extracted_text(resume_text)
    cleaned_jd, jd_warnings = clean_extracted_text(job_description, max_length=25_000)

    if mode == "ai":
        if not ai_consent:
            raise ConsentRequiredError()
        result = await run_llm_analysis(
            resume_text=cleaned_resume,
            job_description=cleaned_jd,
            job_title=job_title,
            company_name=company_name,
            api_key_override=api_key_override,
            provider_override=provider_override,
            model_override=model_override,
        )
    else:
        result = run_rule_based_analysis(
            resume_text=cleaned_resume,
            job_description=cleaned_jd,
            job_title=job_title,
            company_name=company_name,
        )

    extra_warnings = resume_warnings + jd_warnings
    if extra_warnings:
        result = result.model_copy(
            update={"limitations": list(result.limitations) + extra_warnings}
        )

    return result


async def compare_resume_across_roles(
    *,
    resume_text: str,
    targets: list[CompareRoleTarget],
    mode: AnalysisMode = "rule_based",
    ai_consent: bool = False,
    api_key_override: str | None = None,
    provider_override: str | None = None,
    model_override: str | None = None,
) -> CompareRolesResponse:
    """Compare one resume across multiple target roles and identify high-leverage shared gaps."""
    if mode == "ai" and not ai_consent:
        raise ConsentRequiredError()

    results = await asyncio.gather(
        *[
            analyze_resume_against_job(
                resume_text=resume_text,
                job_description=target.job_description,
                job_title=target.job_title,
                company_name=target.company_name,
                mode=mode,
                ai_consent=ai_consent,
                api_key_override=api_key_override,
                provider_override=provider_override,
                model_override=model_override,
            )
            for target in targets
        ]
    )

    available_results = [
        res for res in results if res.skill_coverage.available and res.skill_coverage.percentage is not None
    ]
    best_fit_role: str | None = None
    if available_results:
        best_res = max(
            available_results,
            key=lambda r: (r.skill_coverage.percentage or 0.0, r.skill_coverage.matched_count),
        )
        best_fit_role = best_res.job_title

    missing_map: dict[str, list[str]] = {}
    for res in results:
        for skill in res.missing_skills:
            roles_list = missing_map.setdefault(skill, [])
            if res.job_title not in roles_list:
                roles_list.append(res.job_title)

    categories = get_skill_categories_map(missing_map.keys())
    shared_missing = [
        SharedMissingSkill(
            skill=skill,
            category=categories.get(skill, "Other Technical"),
            missing_in_roles=roles,
            role_count=len(roles),
        )
        for skill, roles in missing_map.items()
    ]
    shared_missing.sort(key=lambda item: (-item.role_count, item.skill.lower()))

    return CompareRolesResponse(
        results=list(results),
        best_fit_role=best_fit_role,
        shared_missing_skills=shared_missing,
    )


async def chat_with_ai_coach(
    *,
    messages: list[ChatMessage],
    resume_text: str | None = None,
    job_description: str | None = None,
    job_title: str = "Target Role",
    analysis_context: dict[str, Any] | None = None,
    ai_consent: bool = False,
    api_key_override: str | None = None,
    provider_override: str | None = None,
    model_override: str | None = None,
) -> ChatResponse:
    """Handle grounded multi-turn AI coaching chat with explicit privacy consent."""
    if not ai_consent:
        raise ConsentRequiredError()
    cleaned_resume, _ = clean_extracted_text(resume_text or "")
    cleaned_jd, _ = clean_extracted_text(job_description or "", max_length=25_000)
    return await run_llm_chat(
        messages=messages,
        resume_text=cleaned_resume,
        job_description=cleaned_jd,
        job_title=job_title,
        analysis_context=analysis_context,
        api_key_override=api_key_override,
        provider_override=provider_override,
        model_override=model_override,
    )


__all__ = [
    "analyze_resume_against_job",
    "compare_resume_across_roles",
    "chat_with_ai_coach",
    "ConsentRequiredError",
    "LLMServiceError",
]
