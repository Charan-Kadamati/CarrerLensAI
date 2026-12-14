"""Automated tests for skill extraction, alias normalization, and deterministic coverage math."""

from __future__ import annotations

from services.skill_extractor import (
    extract_job_requirements,
    extract_resume_information,
    extract_skills_with_evidence,
    normalize_skill_name,
    redact_pii_for_llm,
)
from services.skill_matcher import calculate_skill_coverage, run_rule_based_analysis


def test_skill_alias_normalization_and_boundaries() -> None:
    assert normalize_skill_name("JS") == "JavaScript"
    assert normalize_skill_name("postgres") == "PostgreSQL"
    assert normalize_skill_name("ML") == "Machine Learning"
    assert normalize_skill_name("RESTful API") == "REST API"
    assert normalize_skill_name("Java") == "Java"


def test_java_and_javascript_are_not_conflated() -> None:
    resume = "Built React and JavaScript frontend components with TypeScript and RESTful APIs."
    hits = extract_skills_with_evidence(resume)
    canonicals = {hit.canonical for hit in hits}
    assert "JavaScript" in canonicals
    assert "React" in canonicals
    assert "TypeScript" in canonicals
    assert "REST API" in canonicals
    assert "Java" not in canonicals


def test_nodejs_does_not_falsely_match_javascript_alias() -> None:
    resume = "Built backend microservices using Node.js, Next.js, and Python."
    hits = extract_skills_with_evidence(resume)
    canonicals = {hit.canonical for hit in hits}
    assert "Node.js" in canonicals
    assert "Next.js" in canonicals
    assert "Python" in canonicals
    assert "JavaScript" not in canonicals


def test_postgresql_does_not_falsely_match_standalone_sql_when_absent() -> None:
    resume = "Designed relational tables in Postgres and built FastAPI endpoints."
    hits = extract_skills_with_evidence(resume)
    canonicals = {hit.canonical for hit in hits}
    assert "PostgreSQL" in canonicals
    assert "FastAPI" in canonicals
    assert "SQL" not in canonicals


def test_coverage_calculation_exact_and_deduplicated() -> None:
    coverage, matched, missing = calculate_skill_coverage(
        resume_skills=["python", "Python", "Postgres", "js"],
        required_skills=["Python", "SQL", "PostgreSQL", "FastAPI", "Docker", "python"],
    )
    # Unique required: Python, SQL, PostgreSQL, FastAPI, Docker (5)
    # Matched: Python, PostgreSQL (2) -> 40.0%
    assert coverage.available is True
    assert coverage.required_count == 5
    assert coverage.matched_count == 2
    assert coverage.percentage == 40.0
    assert matched == ["Python", "PostgreSQL"]
    assert missing == ["SQL", "FastAPI", "Docker"]


def test_coverage_unavailable_when_no_required_skills() -> None:
    coverage, matched, missing = calculate_skill_coverage(
        resume_skills=["Python", "SQL"],
        required_skills=[],
    )
    assert coverage.available is False
    assert coverage.percentage is None
    assert coverage.required_count == 0
    assert coverage.matched_count == 0
    assert matched == []
    assert missing == []


def test_job_requirement_extraction_separates_required_and_preferred() -> None:
    jd = """
    Required Skills:
    - Python, SQL, FastAPI, Docker
    Preferred Skills:
    - AWS, Redis
    Qualifications:
    - B.Tech or Bachelor's degree in Computer Science
    Experience:
    - 1+ years of backend engineering experience
    """
    parsed = extract_job_requirements(jd)
    assert set(parsed.required_skills) == {"Python", "SQL", "FastAPI", "Docker"}
    assert set(parsed.preferred_skills) == {"AWS", "Redis"}
    assert len(parsed.qualifications) >= 1
    assert len(parsed.experience_requirements) >= 1


def test_rule_based_end_to_end_analysis_is_grounded() -> None:
    resume = """
    B.Tech in Computer Science
    Experience:
    AI Engineering Intern (May 2024 - Aug 2024)
    - Built Python and SQL pipelines with TensorFlow.
    Projects:
    Document Q&A System using Python and TensorFlow.
    """
    jd = """
    Required Skills:
    - Python, SQL, FastAPI, Docker
    Preferred Skills:
    - AWS
    Qualifications:
    - Bachelor's engineering degree
    """
    result = run_rule_based_analysis(
        resume_text=resume,
        job_description=jd,
        job_title="AI Engineer",
        company_name="Acme Labs",
    )
    assert result.analysis_mode == "rule_based"
    assert result.skill_coverage.percentage == 50.0
    assert result.skill_coverage.matched_count == 2
    assert result.skill_coverage.required_count == 4
    assert {m.skill for m in result.matching_skills} == {"Python", "SQL"}
    assert set(result.missing_skills) == {"FastAPI", "Docker"}
    assert len(result.recommendations) >= 2
    assert len(result.learning_roadmap) >= 2


def test_pii_redaction_before_llm_calls() -> None:
    raw = "Contact jane.doe@example.com or +1 (415) 555-0199 at https://linkedin.com/in/janedoe"
    redacted = redact_pii_for_llm(raw)
    assert "jane.doe@example.com" not in redacted
    assert "555-0199" not in redacted
    assert "linkedin.com/in/janedoe" not in redacted
