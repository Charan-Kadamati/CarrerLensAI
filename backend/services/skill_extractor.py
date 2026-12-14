"""Deterministic skill extraction, requirement parsing, and PII redaction."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Iterable

from data.skills_catalog import ALIAS_TO_CANONICAL, SKILL_DEFINITIONS, SkillDefinition


# Aliases/terms that must respect casing or stricter matching to prevent English prose false positives
CASE_SENSITIVE_TERMS: set[str] = {
    "go",
    "r",
    "rest",
    "spring",
    "tf",
    "dl",
    "cv",
    "ts",
    "js",
}


@dataclass(frozen=True)
class ExtractedSkillHit:
    """Represents a deterministic skill match with supporting evidence snippet."""

    canonical: str
    matched_term: str
    evidence: str
    category: str


@dataclass(frozen=True)
class ExtractedResumeData:
    """Deterministic structured resume extraction output."""

    skills: list[ExtractedSkillHit]
    qualifications: list[str]
    experience: list[str]
    projects: list[str]


@dataclass(frozen=True)
class ExtractedJobData:
    """Deterministic structured job description extraction output."""

    required_skills: list[str]
    preferred_skills: list[str]
    qualifications: list[str]
    experience_requirements: list[str]


def normalize_skill_name(raw_skill: str) -> str:
    """Normalize whitespace, casing, and known aliases to canonical skill names."""
    cleaned = re.sub(r"\s+", " ", raw_skill.strip())
    if not cleaned:
        return ""
    lowered = cleaned.lower()
    if lowered in ALIAS_TO_CANONICAL:
        return ALIAS_TO_CANONICAL[lowered]
    # Also handle stripping trailing punctuation or pluralization
    stripped = lowered.strip(".,;:/()[]{}")
    if stripped in ALIAS_TO_CANONICAL:
        return ALIAS_TO_CANONICAL[stripped]
    return cleaned


def _compile_term_pattern(term: str) -> re.Pattern[str]:
    """Compile a boundary-safe regex pattern for a skill or alias."""
    escaped = re.escape(term)
    # Prevent Node.js / Next.js / file.ts from matching standalone js or ts via '.'
    left = r"(?<![A-Za-z0-9_])" if term.startswith(".") else r"(?<![A-Za-z0-9_.])"
    right = r"(?![A-Za-z0-9_+#])"
    flags = 0 if term.lower() in CASE_SENSITIVE_TERMS else re.IGNORECASE

    # For case-sensitive terms like "go", match capitalized "Go" (not "GO" in prose? actually Go or GO is fine, just not lowercase "go")
    if term.lower() in CASE_SENSITIVE_TERMS:
        if term.lower() == "go":
            pattern_body = r"Go"
        elif term.lower() == "r":
            pattern_body = r"R"
        elif term.lower() == "rest":
            pattern_body = r"REST"
        elif term.lower() == "spring":
            pattern_body = r"Spring"
        else:
            pattern_body = re.escape(term.upper())
        return re.compile(f"{left}{pattern_body}{right}")

    return re.compile(f"{left}{escaped}{right}", flags)


def _build_compiled_patterns() -> list[tuple[SkillDefinition, list[tuple[str, re.Pattern[str]]]]]:
    compiled: list[tuple[SkillDefinition, list[tuple[str, re.Pattern[str]]]]] = []
    for definition in SKILL_DEFINITIONS:
        # Check canonical skill name first for cleanest evidence, then aliases sorted longest-first
        sorted_aliases = sorted(definition.aliases, key=len, reverse=True)
        all_terms = [definition.canonical, *sorted_aliases]
        term_patterns = [(term, _compile_term_pattern(term)) for term in all_terms]
        compiled.append((definition, term_patterns))
    return compiled


_COMPILED_SKILL_PATTERNS = _build_compiled_patterns()


def _extract_snippet_from_lines(lines: list[str], pattern: re.Pattern[str]) -> tuple[str, str] | None:
    """Find the first matching line and return (matched_text, concise_evidence_line)."""
    for line in lines:
        stripped = line.strip(" -*•\t")
        if not stripped:
            continue
        match = pattern.search(stripped)
        if match:
            evidence = stripped if len(stripped) <= 180 else f"{stripped[:177].rstrip()}..."
            return match.group(0), evidence
    return None


def extract_skills_with_evidence(text: str) -> list[ExtractedSkillHit]:
    """Extract canonical technical skills from text with supporting line evidence."""
    if not text.strip():
        return []

    lines = [line for line in text.splitlines() if line.strip()]
    hits: list[ExtractedSkillHit] = []
    seen: set[str] = set()

    for definition, term_patterns in _COMPILED_SKILL_PATTERNS:
        if definition.canonical in seen:
            continue
        for _term, pattern in term_patterns:
            found = _extract_snippet_from_lines(lines, pattern)
            if found:
                matched_text, evidence = found
                # Guard against "SQL" matching solely inside "PostgreSQL" or "MySQL" or "NoSQL"
                if definition.canonical == "SQL":
                    # Check if there is an actual standalone SQL occurrence
                    standalone_sql = re.compile(
                        r"(?<![A-Za-z0-9_])(SQL|Structured Query Language|T-SQL|PL/SQL)(?![A-Za-z0-9_])",
                        re.IGNORECASE,
                    )
                    sql_found = _extract_snippet_from_lines(lines, standalone_sql)
                    if not sql_found:
                        continue
                    matched_text, evidence = sql_found

                seen.add(definition.canonical)
                hits.append(
                    ExtractedSkillHit(
                        canonical=definition.canonical,
                        matched_term=matched_text,
                        evidence=evidence,
                        category=definition.category,
                    )
                )
                break

    return hits


def _split_sections(text: str, section_headers: dict[str, tuple[str, ...]]) -> dict[str, list[str]]:
    """Split text into named sections based on common heading patterns."""
    sections: dict[str, list[str]] = {"_preamble": []}
    for key in section_headers:
        sections[key] = []

    current_section = "_preamble"
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        normalized_heading = re.sub(r"[:\-–—_]+$", "", line).strip().lower()
        matched_header = None
        # Only treat reasonably short lines as section headers
        if len(normalized_heading) <= 65:
            for section_key, keywords in section_headers.items():
                if any(
                    normalized_heading == kw or normalized_heading.startswith(f"{kw} ")
                    for kw in keywords
                ):
                    matched_header = section_key
                    break
        if matched_header:
            current_section = matched_header
            continue
        sections[current_section].append(line)

    return sections


RESUME_SECTION_HEADERS: dict[str, tuple[str, ...]] = {
    "education": ("education", "academic", "qualifications", "certifications", "degrees"),
    "experience": ("experience", "work experience", "employment", "internships", "professional experience"),
    "projects": ("projects", "key projects", "academic projects", "personal projects"),
    "skills": ("skills", "technical skills", "core competencies", "technologies", "tech stack"),
}


JOB_SECTION_HEADERS: dict[str, tuple[str, ...]] = {
    "required": (
        "required skills",
        "requirements",
        "must have",
        "must-have",
        "minimum qualifications",
        "basic qualifications",
        "what you bring",
        "technical requirements",
        "core requirements",
    ),
    "preferred": (
        "preferred skills",
        "preferred qualifications",
        "nice to have",
        "nice-to-have",
        "bonus",
        "preferred",
        "plus",
        "good to have",
    ),
    "qualifications": ("qualifications", "education", "educational requirements"),
    "experience": ("experience requirements", "experience"),
    "responsibilities": ("responsibilities", "what you will do", "about the role", "role responsibilities"),
}


DEGREE_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"\b(Ph\.?D\.?|Doctorate|M\.?Tech|M\.?S\.?|M\.?Sc\.?|Master(?:'s)?|MBA|B\.?Tech|B\.?E\.?|B\.?S\.?|B\.?Sc\.?|Bachelor(?:'s)?|Associate(?:'s)?|Diploma)\b[^.\n]{0,90}",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(AWS Certified|Google Cloud Certified|Azure Certified|TensorFlow Developer|Certified [A-Z][A-Za-z0-9 ]{2,40})\b",
        re.IGNORECASE,
    ),
)

EXPERIENCE_LINE_PATTERN = re.compile(
    r"(\b\d+\s*(?:\+|\-\s*\d+)?\s*(?:years?|yrs?|months?)\b|\b(?:intern|internship|engineer|developer|analyst|scientist|architect|consultant|lead)\b)",
    re.IGNORECASE,
)


def _dedupe_preserve_order(items: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        cleaned = re.sub(r"\s+", " ", item.strip(" -*•\t"))
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


def extract_resume_information(resume_text: str) -> ExtractedResumeData:
    """Deterministically extract skills, qualifications, experience, and projects from resume text."""
    skills = extract_skills_with_evidence(resume_text)
    sections = _split_sections(resume_text, RESUME_SECTION_HEADERS)

    qualifications: list[str] = []
    edu_lines = sections["education"] or resume_text.splitlines()
    for line in edu_lines:
        for pattern in DEGREE_PATTERNS:
            if pattern.search(line):
                qualifications.append(line.strip(" -*•\t"))
                break
    # Also scan full text for certifications if education section existed separately
    if sections["education"]:
        for line in resume_text.splitlines():
            if DEGREE_PATTERNS[1].search(line):
                qualifications.append(line.strip(" -*•\t"))

    experience_lines: list[str] = []
    for line in sections["experience"]:
        cleaned = line.strip(" -*•\t")
        if cleaned and not cleaned.startswith("-") and (
            EXPERIENCE_LINE_PATTERN.search(cleaned) or "|" in cleaned or "20" in cleaned
        ):
            experience_lines.append(cleaned)
    if not experience_lines:
        for line in resume_text.splitlines():
            cleaned = line.strip(" -*•\t")
            if len(cleaned) <= 160 and re.search(
                r"\b(intern|internship|years? of experience|software engineer|ai engineer|developer|data analyst)\b",
                cleaned,
                re.IGNORECASE,
            ):
                experience_lines.append(cleaned)

    projects: list[str] = []
    for line in sections["projects"]:
        cleaned = line.strip(" -*•\t")
        # Prefer project title lines (e.g., numbered or containing '—', '-', ':')
        if cleaned and (
            re.match(r"^\d+[\.\)]\s+", cleaned)
            or "—" in cleaned
            or " - " in cleaned
            or len(cleaned) <= 95
        ):
            if not cleaned.lower().startswith(("built ", "implemented ", "trained ", "deployed ", "developed ")):
                projects.append(re.sub(r"^\d+[\.\)]\s+", "", cleaned))
    if not projects and sections["projects"]:
        projects.extend(line.strip(" -*•\t") for line in sections["projects"][:4])

    return ExtractedResumeData(
        skills=skills,
        qualifications=_dedupe_preserve_order(qualifications)[:8],
        experience=_dedupe_preserve_order(experience_lines)[:8],
        projects=_dedupe_preserve_order(projects)[:8],
    )


def _split_inline_clauses(lines: list[str]) -> list[str]:
    """Split single-line/paragraph clauses so inline 'Required:' and 'Preferred:' segments separate cleanly."""
    clauses: list[str] = []
    splitter = re.compile(
        r"(?<=[.!?])\s+|\s+(?=(?:Required(?:\s+Skills)?|Preferred(?:\s+Skills)?|Nice[- ]to[- ]have|Bonus(?:\s+Skills)?|Qualifications|Experience(?:\s+Requirements)?)\s*:)",
        re.IGNORECASE,
    )
    for line in lines:
        parts = [part.strip() for part in splitter.split(line) if part.strip()]
        clauses.extend(parts)
    return clauses


def extract_job_requirements(job_description: str) -> ExtractedJobData:
    """Deterministically extract required skills, preferred skills, qualifications, and experience."""
    sections = _split_sections(job_description, JOB_SECTION_HEADERS)

    # Identify required vs preferred skills using section boundaries + inline sentence/clause cues
    preferred_text_lines = list(sections["preferred"])
    required_text_lines = list(sections["required"])

    other_clauses = _split_inline_clauses(
        sections["_preamble"]
        + sections["responsibilities"]
        + sections["qualifications"]
        + sections["experience"]
    )
    for clause in other_clauses:
        has_pref = bool(
            re.search(r"\b(preferred|nice to have|nice-to-have|bonus|optional|plus)\b", clause, re.IGNORECASE)
        )
        has_req = bool(
            re.search(r"\b(required|must have|must-have|mandatory|minimum)\b", clause, re.IGNORECASE)
        )
        if has_pref and not has_req:
            preferred_text_lines.append(clause)
        else:
            required_text_lines.append(clause)

    required_hits = extract_skills_with_evidence("\n".join(required_text_lines))
    preferred_hits = extract_skills_with_evidence("\n".join(preferred_text_lines))

    required_skills = [hit.canonical for hit in required_hits]
    required_set = set(required_skills)
    preferred_skills = [
        hit.canonical for hit in preferred_hits if hit.canonical not in required_set
    ]

    qualifications: list[str] = []
    qual_source = sections["qualifications"] or job_description.splitlines()
    for line in qual_source:
        if any(pattern.search(line) for pattern in DEGREE_PATTERNS) or re.search(
            r"\b(degree|bachelor|master|phd|diploma|certification)\b", line, re.IGNORECASE
        ):
            qualifications.append(line.strip(" -*•\t"))

    exp_reqs: list[str] = []
    exp_source = sections["experience"] or job_description.splitlines()
    for line in exp_source:
        if re.search(r"\b(\d+\s*(?:\+|\-\s*\d+)?\s*(?:years?|yrs?)|experience|internship)\b", line, re.IGNORECASE):
            if not re.search(r"\b(required skills|preferred skills)\b", line, re.IGNORECASE):
                exp_reqs.append(line.strip(" -*•\t"))

    return ExtractedJobData(
        required_skills=_dedupe_preserve_order(required_skills),
        preferred_skills=_dedupe_preserve_order(preferred_skills),
        qualifications=_dedupe_preserve_order(qualifications)[:6],
        experience_requirements=_dedupe_preserve_order(exp_reqs)[:6],
    )


def redact_pii_for_llm(text: str) -> str:
    """Remove direct personal identifiers (emails, phone numbers, URLs) before external LLM calls."""
    redacted = re.sub(
        r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b",
        "[REDACTED_EMAIL]",
        text,
    )
    redacted = re.sub(
        r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\d{10})",
        "[REDACTED_PHONE]",
        redacted,
    )
    redacted = re.sub(
        r"https?://(?:www\.)?(?:linkedin\.com|github\.com|gitlab\.com|x\.com|twitter\.com)/[^\s,)]+",
        "[REDACTED_PROFILE_URL]",
        redacted,
        flags=re.IGNORECASE,
    )
    return redacted
