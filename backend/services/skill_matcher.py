"""Deterministic skill normalization, coverage calculation, and rule-based analysis."""

from __future__ import annotations

import re
from typing import Iterable

from data.skills_catalog import SKILL_BY_CANONICAL
from schemas.analysis import (
    AnalysisResponse,
    ExperienceComparison,
    JobRequirements,
    PreferredSkillMatch,
    QualificationComparison,
    Recommendation,
    ResumeImprovement,
    ResumeSummary,
    RoadmapItem,
    SkillCoverage,
    SkillMatch,
)
from services.skill_extractor import (
    ExtractedJobData,
    ExtractedResumeData,
    extract_job_requirements,
    extract_resume_information,
    normalize_skill_name,
)


def get_skill_categories_map(skills: Iterable[str]) -> dict[str, str]:
    """Map canonical skills to their curated engineering category."""
    mapping: dict[str, str] = {}
    for skill in skills:
        definition = SKILL_BY_CANONICAL.get(skill)
        mapping[skill] = definition.category if definition else "Other Technical"
    return mapping


def deduplicate_normalized_skills(skills: Iterable[str]) -> list[str]:
    """Normalize skill names and deduplicate case-insensitively while preserving order."""
    seen: set[str] = set()
    unique: list[str] = []
    for raw in skills:
        canonical = normalize_skill_name(raw)
        if not canonical:
            continue
        key = canonical.lower()
        if key not in seen:
            seen.add(key)
            unique.append(canonical)
    return unique


def calculate_skill_coverage(
    resume_skills: Iterable[str],
    required_skills: Iterable[str],
) -> tuple[SkillCoverage, list[str], list[str]]:
    """
    Compute deterministic required-skill coverage:
        Skill coverage = (Number of matched required skills / Total unique required skills) * 100

    Returns (SkillCoverage, matched_canonical_skills, missing_canonical_skills).
    Never divides by zero when no identifiable required skills exist.
    """
    unique_resume = deduplicate_normalized_skills(resume_skills)
    resume_lookup = {skill.lower(): skill for skill in unique_resume}

    unique_required = deduplicate_normalized_skills(required_skills)
    required_count = len(unique_required)

    if required_count == 0:
        return (
            SkillCoverage(
                percentage=None,
                available=False,
                matched_count=0,
                required_count=0,
                formula="Unavailable: 0 identifiable required skills found in the job description.",
                label="Skill Coverage",
            ),
            [],
            [],
        )

    matched: list[str] = []
    missing: list[str] = []
    for req in unique_required:
        if req.lower() in resume_lookup:
            matched.append(req)
        else:
            missing.append(req)

    matched_count = len(matched)
    percentage = round((matched_count / required_count) * 100, 1)
    pct_display = int(percentage) if percentage.is_integer() else percentage
    formula = f"({matched_count} / {required_count}) × 100 = {pct_display}%"

    return (
        SkillCoverage(
            percentage=percentage,
            available=True,
            matched_count=matched_count,
            required_count=required_count,
            formula=formula,
            label="Skill Coverage",
        ),
        matched,
        missing,
    )


def _compare_qualifications(
    job_quals: list[str],
    resume_quals: list[str],
) -> list[QualificationComparison]:
    if not job_quals:
        return []

    resume_joined = " ".join(resume_quals).lower()
    results: list[QualificationComparison] = []

    bachelor_tokens = ("b.tech", "b.e", "b.s", "b.sc", "bachelor", "undergraduate", "engineering degree")
    master_tokens = ("m.tech", "m.s", "m.sc", "master", "mba", "graduate degree")
    phd_tokens = ("ph.d", "phd", "doctorate")
    cs_tokens = ("computer science", "software", "ai", "data science", "engineering", "statistics", "mathematics")

    has_bachelor = any(tok in resume_joined for tok in bachelor_tokens)
    has_master = any(tok in resume_joined for tok in master_tokens)
    has_phd = any(tok in resume_joined for tok in phd_tokens)
    has_cs = any(tok in resume_joined for tok in cs_tokens)

    for req in job_quals:
        req_lower = req.lower()
        evidence = "; ".join(resume_quals[:2]) if resume_quals else "No matching degree or certification listed in resume."
        if any(tok in req_lower for tok in phd_tokens):
            status = "matched" if has_phd else ("partial" if has_master else "missing")
        elif any(tok in req_lower for tok in master_tokens):
            status = "matched" if (has_master or has_phd) else ("partial" if has_bachelor else "missing")
        elif any(tok in req_lower for tok in bachelor_tokens) or "degree" in req_lower:
            if has_bachelor or has_master or has_phd:
                status = "matched" if (has_cs or not any(tok in req_lower for tok in cs_tokens)) else "partial"
            else:
                status = "missing"
        else:
            status = "partial" if resume_quals else "missing"

        results.append(
            QualificationComparison(
                requirement=req,
                status=status,
                evidence=evidence,
            )
        )
    return results


def _extract_max_years(text: str) -> float:
    years = [float(match) for match in re.findall(r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)", text, re.IGNORECASE)]
    months = [float(match) / 12.0 for match in re.findall(r"(\d+(?:\.\d+)?)\s*(?:months?)", text, re.IGNORECASE)]
    return max(years + months, default=0.0)


def _compare_experience(
    job_exp: list[str],
    resume_exp: list[str],
    resume_projects: list[str],
    full_resume_text: str,
) -> list[ExperienceComparison]:
    if not job_exp:
        return []

    resume_years = _extract_max_years(full_resume_text)
    has_intern_or_role = len(resume_exp) > 0
    has_projects = len(resume_projects) > 0
    evidence_parts = resume_exp[:2] + ([f"Projects: {resume_projects[0]}"] if resume_projects else [])
    evidence = "; ".join(evidence_parts) if evidence_parts else "No work experience or internship entries detected in resume."

    results: list[ExperienceComparison] = []
    for req in job_exp:
        range_match = re.search(
            r"(\d+(?:\.\d+)?)\s*(?:to|-|–)\s*\d+(?:\.\d+)?\s*(?:years?|yrs?)",
            req,
            re.IGNORECASE,
        )
        if range_match:
            required_min_years = float(range_match.group(1))
        else:
            req_years_matches = re.findall(
                r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)", req, re.IGNORECASE
            )
            required_min_years = float(req_years_matches[0]) if req_years_matches else 0.0

        if required_min_years == 0.0:
            if has_intern_or_role:
                status = "matched"
            elif has_projects:
                status = "partial"
            else:
                status = "missing"
        elif resume_years >= required_min_years:
            status = "matched"
        elif has_intern_or_role or has_projects or "0 to" in req.lower() or "internship" in req.lower():
            status = "partial"
        else:
            status = "missing"

        results.append(
            ExperienceComparison(
                requirement=req,
                status=status,
                evidence=evidence,
            )
        )
    return results


def _build_recommendations(
    missing_required: list[str],
    missing_preferred: list[str],
    job_title: str,
) -> list[Recommendation]:
    recommendations: list[Recommendation] = []
    for index, skill in enumerate(missing_required):
        definition = SKILL_BY_CANONICAL.get(skill)
        action = (
            definition.learning_tip
            if definition and definition.learning_tip
            else f"Build a focused hands-on mini-project demonstrating {skill}."
        )
        priority = "High" if index < 4 else "Medium"
        recommendations.append(
            Recommendation(
                skill=skill,
                priority=priority,
                action=action,
                reason=f"Listed as a required skill for {job_title}, not currently evidenced in your resume.",
            )
        )

    for skill in missing_preferred[:3]:
        definition = SKILL_BY_CANONICAL.get(skill)
        action = (
            definition.learning_tip
            if definition and definition.learning_tip
            else f"Explore foundational concepts and a starter example with {skill}."
        )
        recommendations.append(
            Recommendation(
                skill=skill,
                priority="Low",
                action=action,
                reason=f"Preferred bonus skill for {job_title} that can strengthen your profile.",
            )
        )

    return recommendations


def _build_learning_roadmap(
    missing_required: list[str],
    missing_preferred: list[str],
    job_title: str,
) -> list[RoadmapItem]:
    targets = missing_required[:4] + missing_preferred[:2]
    if not targets:
        return [
            RoadmapItem(
                week=1,
                topic=f"Portfolio & Interview Readiness for {job_title}",
                task="Document architecture trade-offs, test coverage, and measurable metrics for your top two projects.",
                target_skill="System Design & Communication",
            )
        ]

    roadmap: list[RoadmapItem] = []
    for idx, skill in enumerate(targets[:6], start=1):
        definition = SKILL_BY_CANONICAL.get(skill)
        tip = (
            definition.learning_tip
            if definition and definition.learning_tip
            else f"Complete a guided tutorial and build a small GitHub sample using {skill}."
        )
        roadmap.append(
            RoadmapItem(
                week=idx,
                topic=f"{skill} Fundamentals & Applied Practice",
                task=tip,
                target_skill=skill,
            )
        )
    return roadmap


def _build_resume_improvements(
    resume_data: ExtractedResumeData,
    job_data: ExtractedJobData,
    missing_required: list[str],
    resume_text: str,
) -> list[ResumeImprovement]:
    improvements: list[ResumeImprovement] = []

    if not re.search(r"\b\d+[%xX]|\b\d+\s*(?:ms|s|users|requests|records|hours)\b", resume_text):
        improvements.append(
            ResumeImprovement(
                section="Experience & Projects",
                suggestion="Quantify existing project outcomes using real metrics you observed (e.g., latency, dataset size, accuracy, or time saved).",
                rationale="Concrete metrics make verified accomplishments easier for technical reviewers to evaluate.",
            )
        )

    if not resume_data.projects:
        improvements.append(
            ResumeImprovement(
                section="Projects",
                suggestion="Add a dedicated Projects section summarizing 2–3 real projects, tools used, and your specific contribution.",
                rationale="Structured project descriptions surface applied skills clearly.",
            )
        )

    if missing_required:
        improvements.append(
            ResumeImprovement(
                section="Skills & Learning Proof",
                suggestion=(
                    f"Only add missing skills ({', '.join(missing_required[:4])}) after building and verifying hands-on projects with them—never list unpracticed tools."
                ),
                rationale="Honest, project-backed skills build credibility during technical interviews.",
            )
        )

    if not job_data.required_skills:
        improvements.append(
            ResumeImprovement(
                section="Job Description Clarity",
                suggestion="Paste the complete job requirements section (including tools, languages, and frameworks) for a more accurate gap breakdown.",
                rationale="No specific technical skills were detected in the supplied job description.",
            )
        )

    if not improvements:
        improvements.append(
            ResumeImprovement(
                section="Technical Alignment",
                suggestion="Group your existing skills by category (Languages, Frameworks, Cloud/DevOps) and place role-relevant projects near the top.",
                rationale="Clear visual hierarchy highlights your confirmed match quickly.",
            )
        )

    return improvements


def run_rule_based_analysis(
    *,
    resume_text: str,
    job_description: str,
    job_title: str,
    company_name: str | None = None,
) -> AnalysisResponse:
    """Execute full deterministic rule-based resume vs job description analysis."""
    resume_data = extract_resume_information(resume_text)
    job_data = extract_job_requirements(job_description)

    resume_skill_hits = {hit.canonical.lower(): hit for hit in resume_data.skills}
    resume_skill_names = [hit.canonical for hit in resume_data.skills]

    coverage, matched_required, missing_required = calculate_skill_coverage(
        resume_skill_names,
        job_data.required_skills,
    )

    matching_skills: list[SkillMatch] = []
    for skill in matched_required:
        hit = resume_skill_hits[skill.lower()]
        matched_via = hit.matched_term if hit.matched_term.lower() != skill.lower() else None
        matching_skills.append(
            SkillMatch(
                skill=skill,
                evidence=hit.evidence,
                matched_via=matched_via,
            )
        )

    preferred_matches: list[PreferredSkillMatch] = []
    missing_preferred: list[str] = []
    for pref in deduplicate_normalized_skills(job_data.preferred_skills):
        hit = resume_skill_hits.get(pref.lower())
        if hit:
            preferred_matches.append(
                PreferredSkillMatch(skill=pref, evidence=hit.evidence)
            )
        else:
            missing_preferred.append(pref)

    qualification_analysis = _compare_qualifications(
        job_data.qualifications,
        resume_data.qualifications,
    )
    experience_analysis = _compare_experience(
        job_data.experience_requirements,
        resume_data.experience,
        resume_data.projects,
        resume_text,
    )

    recommendations = _build_recommendations(missing_required, missing_preferred, job_title)
    learning_roadmap = _build_learning_roadmap(missing_required, missing_preferred, job_title)
    resume_improvements = _build_resume_improvements(
        resume_data, job_data, missing_required, resume_text
    )

    limitations = [
        "Rule-based demo mode uses deterministic dictionary matching and alias normalization rather than deep semantic LLM reasoning.",
        "Niche domain tools or implicit experience outside the curated skill catalog may not be detected automatically.",
        "Skill Coverage reflects keyword alignment against extracted required skills and is NOT an official ATS score or hiring prediction.",
    ]
    if not coverage.available:
        limitations.insert(
            0,
            "No identifiable required technical skills were found in the job description, so Skill Coverage is marked unavailable.",
        )

    all_skills_in_report = deduplicate_normalized_skills(
        resume_skill_names + job_data.required_skills + job_data.preferred_skills
    )

    return AnalysisResponse(
        analysis_mode="rule_based",
        provider="rule_based",
        model=None,
        job_title=job_title,
        company_name=company_name,
        resume_summary=ResumeSummary(
            technical_skills=resume_skill_names,
            qualifications=resume_data.qualifications,
            experience=resume_data.experience,
            projects=resume_data.projects,
        ),
        job_requirements=JobRequirements(
            required_skills=deduplicate_normalized_skills(job_data.required_skills),
            preferred_skills=deduplicate_normalized_skills(job_data.preferred_skills),
            qualifications=job_data.qualifications,
            experience_requirements=job_data.experience_requirements,
        ),
        skill_coverage=coverage,
        matching_skills=matching_skills,
        missing_skills=missing_required,
        preferred_skill_matches=preferred_matches,
        missing_preferred_skills=missing_preferred,
        qualification_analysis=qualification_analysis,
        experience_analysis=experience_analysis,
        recommendations=recommendations,
        learning_roadmap=learning_roadmap,
        resume_improvements=resume_improvements,
        skill_categories=get_skill_categories_map(all_skills_in_report),
        limitations=limitations,
    )
