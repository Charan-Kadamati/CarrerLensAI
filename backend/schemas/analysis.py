"""Pydantic v2 request and response schemas for CareerLens AI."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, SecretStr, field_validator


AnalysisMode = Literal["rule_based", "ai"]
ComparisonStatus = Literal["matched", "partial", "missing"]
PriorityLevel = Literal["High", "Medium", "Low"]


class ResumeSummary(BaseModel):
    """Structured summary of information extracted from the candidate resume."""

    technical_skills: list[str] = Field(
        default_factory=list,
        description="Canonical technical skills explicitly found in the resume.",
    )
    qualifications: list[str] = Field(
        default_factory=list,
        description="Degrees, diplomas, or certifications mentioned in the resume.",
    )
    experience: list[str] = Field(
        default_factory=list,
        description="Work roles, internships, or duration highlights from the resume.",
    )
    projects: list[str] = Field(
        default_factory=list,
        description="Notable technical projects extracted from the resume.",
    )


class JobRequirements(BaseModel):
    """Structured requirements extracted from the target job description."""

    required_skills: list[str] = Field(
        default_factory=list,
        description="Unique canonical required technical skills.",
    )
    preferred_skills: list[str] = Field(
        default_factory=list,
        description="Unique canonical preferred or nice-to-have technical skills.",
    )
    qualifications: list[str] = Field(
        default_factory=list,
        description="Educational or certification requirements in the job description.",
    )
    experience_requirements: list[str] = Field(
        default_factory=list,
        description="Years or type of experience requested in the job description.",
    )


class SkillCoverage(BaseModel):
    """Deterministic required-skill coverage calculation."""

    percentage: Optional[float] = Field(
        default=None,
        description="Percentage of required skills matched (0-100), or null if no required skills were identified.",
    )
    available: bool = Field(
        default=True,
        description="False when the job description has zero identifiable required skills.",
    )
    matched_count: int = Field(
        default=0,
        ge=0,
        description="Number of unique required skills matched in the resume.",
    )
    required_count: int = Field(
        default=0,
        ge=0,
        description="Total unique required skills extracted from the job description.",
    )
    formula: str = Field(
        default="0 / 0 * 100 = Unavailable",
        description="Human-readable transparent calculation breakdown.",
    )
    label: str = Field(
        default="Skill Coverage",
        description="Explicit metric label clarifying this is skill coverage, not an ATS or hiring score.",
    )


class SkillMatch(BaseModel):
    """A matched required skill paired with direct supporting evidence from the resume."""

    skill: str = Field(..., min_length=1)
    evidence: str = Field(..., min_length=1)
    matched_via: Optional[str] = Field(
        default=None,
        description="Original keyword/alias in the resume if normalized.",
    )


class PreferredSkillMatch(BaseModel):
    """A matched preferred skill with supporting resume evidence."""

    skill: str = Field(..., min_length=1)
    evidence: str = Field(..., min_length=1)


class QualificationComparison(BaseModel):
    """Comparison between a job qualification requirement and resume evidence."""

    requirement: str = Field(..., min_length=1)
    status: ComparisonStatus
    evidence: str = Field(..., min_length=1)


class ExperienceComparison(BaseModel):
    """Comparison between a job experience requirement and resume evidence."""

    requirement: str = Field(..., min_length=1)
    status: ComparisonStatus
    evidence: str = Field(..., min_length=1)


class Recommendation(BaseModel):
    """Actionable self-improvement recommendation for a missing or partial skill."""

    skill: str = Field(..., min_length=1)
    priority: PriorityLevel
    action: str = Field(..., min_length=1)
    reason: str = Field(default="")


class RoadmapItem(BaseModel):
    """Weekly learning roadmap entry."""

    week: int = Field(..., ge=1, le=52)
    topic: str = Field(..., min_length=1)
    task: str = Field(..., min_length=1)
    target_skill: str = Field(default="")


class ResumeImprovement(BaseModel):
    """Honest, evidence-grounded suggestion for presenting existing experience more clearly."""

    section: str = Field(..., min_length=1)
    suggestion: str = Field(..., min_length=1)
    rationale: str = Field(default="")


class FastLLMAnalysisOutput(BaseModel):
    """Slim semantic schema sent to LLMs; deterministic fields are computed server-side."""

    resume_summary: ResumeSummary
    job_requirements: JobRequirements
    matching_skills: list[SkillMatch] = Field(default_factory=list)
    preferred_skill_matches: list[PreferredSkillMatch] = Field(default_factory=list)
    qualification_analysis: list[QualificationComparison] = Field(default_factory=list)
    experience_analysis: list[ExperienceComparison] = Field(default_factory=list)
    recommendations: list[Recommendation] = Field(default_factory=list)
    learning_roadmap: list[RoadmapItem] = Field(default_factory=list)
    resume_improvements: list[ResumeImprovement] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)


class LLMAnalysisOutput(FastLLMAnalysisOutput):
    """Gemini-compatible structured output schema (excludes dict fields like additionalProperties)."""

    analysis_mode: AnalysisMode = "ai"
    provider: str = Field(default="gemini")
    model: Optional[str] = Field(default=None)
    job_title: str
    company_name: Optional[str] = Field(default=None)
    skill_coverage: SkillCoverage
    missing_skills: list[str] = Field(default_factory=list)
    missing_preferred_skills: list[str] = Field(default_factory=list)
    privacy_notice: str = Field(
        default="Documents are processed in memory and are not permanently stored."
    )


class AnalysisResponse(LLMAnalysisOutput):
    """Complete structured response returned by CareerLens AI analysis endpoints."""

    analysis_mode: AnalysisMode
    provider: str = Field(default="rule_based")
    skill_categories: dict[str, str] = Field(
        default_factory=dict,
        description="Mapping from canonical skill name to engineering domain category.",
    )


class CompareRoleTarget(BaseModel):
    """One target role entry inside a multi-role comparison request."""

    job_title: str = Field(..., min_length=1, max_length=120)
    company_name: Optional[str] = Field(default=None, max_length=120)
    job_description: str = Field(..., min_length=30, max_length=25000)

    @field_validator("job_title", "job_description")
    @classmethod
    def strip_target_fields(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        return cleaned

    @field_validator("company_name")
    @classmethod
    def strip_target_company(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class CompareRolesRequest(BaseModel):
    """JSON payload for POST /api/compare-roles."""

    resume_text: str = Field(..., min_length=30, max_length=40000)
    targets: list[CompareRoleTarget] = Field(..., min_length=2, max_length=4)
    mode: AnalysisMode = Field(default="rule_based")
    ai_consent: bool = Field(default=False)
    api_key: Optional[SecretStr] = Field(
        default=None,
        description="Optional per-request session API key (held in memory only, never stored or logged).",
    )
    provider: Optional[str] = Field(default=None, max_length=40)
    model: Optional[str] = Field(default=None, max_length=120)

    @field_validator("resume_text")
    @classmethod
    def strip_resume(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Resume text cannot be empty or whitespace only.")
        return cleaned


class SharedMissingSkill(BaseModel):
    """A missing skill aggregated across multiple compared roles."""

    skill: str
    category: str
    missing_in_roles: list[str]
    role_count: int


class CompareRolesResponse(BaseModel):
    """Response from POST /api/compare-roles."""

    results: list[AnalysisResponse]
    best_fit_role: Optional[str] = None
    shared_missing_skills: list[SharedMissingSkill] = Field(default_factory=list)


class ChatMessage(BaseModel):
    """Single message in the AI Career Coach conversation."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)

    @field_validator("content")
    @classmethod
    def strip_content(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message content cannot be empty.")
        return cleaned


class ChatRequest(BaseModel):
    """JSON payload for POST /api/chat."""

    messages: list[ChatMessage] = Field(..., min_length=1, max_length=20)
    resume_text: Optional[str] = Field(default=None, max_length=40000)
    job_description: Optional[str] = Field(default=None, max_length=25000)
    job_title: str = Field(default="Target Role", min_length=1, max_length=120)
    analysis_context: Optional[dict[str, Any]] = Field(
        default=None,
        description="Optional summarized analysis metrics to ground AI coaching replies.",
    )
    ai_consent: bool = Field(default=False)
    api_key: Optional[SecretStr] = Field(default=None)
    provider: Optional[str] = Field(default=None, max_length=40)
    model: Optional[str] = Field(default=None, max_length=120)


class ChatResponse(BaseModel):
    """Response from POST /api/chat."""

    reply: str
    provider: str
    model: str


class AnalyzeTextRequest(BaseModel):
    """JSON payload for POST /api/analyze."""

    resume_text: str = Field(..., min_length=30, max_length=40000)
    job_description: str = Field(..., min_length=30, max_length=25000)
    job_title: str = Field(default="Target Role", min_length=1, max_length=120)
    company_name: Optional[str] = Field(default=None, max_length=120)
    mode: AnalysisMode = Field(default="rule_based")
    ai_consent: bool = Field(
        default=False,
        description="Explicit user consent required before transmitting resume text to an external AI provider.",
    )
    api_key: Optional[SecretStr] = Field(
        default=None,
        description="Optional per-request session API key (Gemini, Anthropic Claude, or OpenAI; held in memory only).",
    )
    provider: Optional[str] = Field(
        default=None,
        max_length=40,
        description="Optional explicit provider override ('gemini', 'anthropic', 'openai', or 'openai_compatible'). Auto-detected from API key prefix if omitted.",
    )
    model: Optional[str] = Field(
        default=None,
        max_length=120,
        description="Optional model identifier when using a session API key.",
    )

    @field_validator("resume_text", "job_description", "job_title")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        return cleaned

    @field_validator("company_name")
    @classmethod
    def strip_optional_company(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ExtractResumeResponse(BaseModel):
    """Response from POST /api/extract-resume."""

    filename: str
    file_type: Literal["pdf", "docx", "txt"]
    file_size_bytes: int
    character_count: int
    word_count: int
    extracted_text: str
    warnings: list[str] = Field(default_factory=list)


class ProviderCapabilities(BaseModel):
    """Server-side LLM configuration status without exposing any secret values."""

    rule_based_available: bool = True
    ai_available: bool = False
    configured_provider: str = "none"
    configured_model: Optional[str] = None
    ai_disabled_reason: Optional[str] = None


class HealthResponse(BaseModel):
    """Response from GET /health."""

    status: Literal["ok"] = "ok"
    app_name: str = "CareerLens AI"
    version: str = "1.0.0"
    available_modes: list[AnalysisMode]
    capabilities: ProviderCapabilities
    max_file_size_bytes: int


class SampleJobDescription(BaseModel):
    """Preset sample job description metadata and body."""

    id: str
    job_title: str
    company_name: str
    job_description: str


class SampleDataResponse(BaseModel):
    """Response from GET /api/sample."""

    sample_resume_title: str
    sample_resume_text: str
    sample_jobs: list[SampleJobDescription]


class ErrorDetail(BaseModel):
    """Structured error payload for API error responses."""

    code: str
    message: str
    fallback_available: bool = False
    suggestion: Optional[str] = None
