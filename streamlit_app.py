"""Streamlit interface for CareerLens AI reusing the core Python analysis modules."""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

import streamlit as st
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(BACKEND_DIR / ".env")

from data.skills_catalog import SAMPLE_JOBS, SAMPLE_RESUME_TEXT  # noqa: E402
from schemas.analysis import AnalysisResponse, ChatMessage  # noqa: E402
from services.analyzer import (  # noqa: E402
    ConsentRequiredError,
    LLMServiceError,
    analyze_resume_against_job,
    chat_with_ai_coach,
)
from services.document_parser import DocumentValidationError, extract_resume_from_bytes  # noqa: E402
from services.llm_service import get_provider_capabilities  # noqa: E402

st.set_page_config(
    page_title="CareerLens AI — Resume & Job Description Analyzer",
    page_icon="🔍",
    layout="wide",
)


def _run_async(coro):
    return asyncio.run(coro)


def main() -> None:
    st.title("CareerLens AI — Resume & Job Description Analyzer")
    st.caption(
        "Candidate self-improvement tool: transparent Skill Coverage, resume evidence, "
        "gap analysis, and a practical learning roadmap. Not an automated hiring or ranking system."
    )

    caps = get_provider_capabilities()

    with st.sidebar:
        st.header("Analysis Configuration")
        selected_mode = st.radio(
            "Analysis Mode",
            options=["rule_based", "ai"],
            index=1 if caps.ai_available else 0,
            format_func=lambda m: (
                "Rule-Based Demo Mode (No API Key)"
                if m == "rule_based"
                else "AI-Powered Mode (Gemini / Server)"
            ),
        )

        session_api_key = ""
        session_model = caps.configured_model or "gemini-2.5-flash"
        ai_consent = False
        if selected_mode == "ai" or caps.ai_available:
            session_api_key = st.text_input(
                "Gemini API Key (Session Only)",
                type="password",
                placeholder="AIza..." if not caps.ai_available else "Using server key (optional override)",
            )
            session_model = st.text_input("Gemini Model", value=session_model)
            ai_consent = st.checkbox(
                "I consent to sending redacted resume text to the Gemini API.",
                value=True,
            )

        st.divider()
        st.markdown("### Privacy & Scope")
        st.write(
            "- Uploaded files are parsed in memory only (max 3 MB).\n"
            "- No permanent storage or database.\n"
            "- Direct identifiers (email, phone, profile links) are redacted before AI calls."
        )

    if "resume_text" not in st.session_state:
        st.session_state.resume_text = ""
    if "job_title" not in st.session_state:
        st.session_state.job_title = SAMPLE_JOBS[0]["job_title"]
    if "company_name" not in st.session_state:
        st.session_state.company_name = SAMPLE_JOBS[0]["company_name"]
    if "job_description" not in st.session_state:
        st.session_state.job_description = ""
    if "analysis_result" not in st.session_state:
        st.session_state.analysis_result = None
    if "ai_error" not in st.session_state:
        st.session_state.ai_error = None
    if "chat_history" not in st.session_state:
        st.session_state.chat_history = []

    top_actions_col1, top_actions_col2 = st.columns([1, 3])
    with top_actions_col1:
        if st.button("Load Synthetic Sample", use_container_width=True):
            st.session_state.resume_text = SAMPLE_RESUME_TEXT
            st.session_state.job_title = SAMPLE_JOBS[0]["job_title"]
            st.session_state.company_name = SAMPLE_JOBS[0]["company_name"]
            st.session_state.job_description = SAMPLE_JOBS[0]["job_description"]
            st.session_state.analysis_result = None
            st.session_state.ai_error = None

    col_left, col_right = st.columns(2, gap="large")

    with col_left:
        st.subheader("1. Resume Input")
        input_method = st.tabs(["Upload Resume File", "Paste Resume Text"])

        with input_method[0]:
            uploaded = st.file_uploader(
                "Upload PDF, DOCX, or TXT (max 3 MB)",
                type=["pdf", "docx", "txt"],
                help="Files are extracted in memory and never saved to disk.",
            )
            if uploaded is not None:
                raw_bytes = uploaded.getvalue()
                st.caption(f"Selected: `{uploaded.name}` ({len(raw_bytes) / 1024:.1f} KB)")
                try:
                    parsed = extract_resume_from_bytes(
                        filename=uploaded.name,
                        data=raw_bytes,
                    )
                    st.session_state.resume_text = parsed.extracted_text
                    st.success(f"Extracted {len(parsed.extracted_text):,} characters cleanly.")
                    for warning in parsed.warnings:
                        st.warning(warning)
                except DocumentValidationError as exc:
                    st.error(exc.message)
                    if exc.suggestion:
                        st.info(exc.suggestion)

        with input_method[1]:
            st.session_state.resume_text = st.text_area(
                "Resume Text",
                value=st.session_state.resume_text,
                height=300,
                placeholder="Paste your resume content here...",
            )

    with col_right:
        st.subheader("2. Job Description")
        preset_titles = ["Custom"] + [job["job_title"] for job in SAMPLE_JOBS]
        chosen_preset = st.selectbox("Load Sample Job Description", options=preset_titles)
        if chosen_preset != "Custom":
            selected_job = next(j for j in SAMPLE_JOBS if j["job_title"] == chosen_preset)
            if st.button(f"Apply '{chosen_preset}' Preset"):
                st.session_state.job_title = selected_job["job_title"]
                st.session_state.company_name = selected_job["company_name"]
                st.session_state.job_description = selected_job["job_description"]

        title_col, comp_col = st.columns(2)
        with title_col:
            st.session_state.job_title = st.text_input("Job Title", value=st.session_state.job_title)
        with comp_col:
            st.session_state.company_name = st.text_input(
                "Company Name (Optional)",
                value=st.session_state.company_name,
            )

        st.session_state.job_description = st.text_area(
            "Job Description",
            value=st.session_state.job_description,
            height=220,
            placeholder="Paste the full job description including required & preferred skills...",
        )
        st.caption(f"Character count: {len(st.session_state.job_description):,}")

    analyze_clicked = st.button("Analyze Resume", type="primary", use_container_width=True)

    if analyze_clicked:
        st.session_state.ai_error = None
        if len(st.session_state.resume_text.strip()) < 30:
            st.error("Please upload a valid resume or paste at least 30 characters of resume text.")
        elif len(st.session_state.job_description.strip()) < 30:
            st.error("Please enter a job description with at least 30 characters.")
        else:
            with st.spinner("Analyzing resume against job requirements..."):
                try:
                    result = _run_async(
                        analyze_resume_against_job(
                            resume_text=st.session_state.resume_text,
                            job_description=st.session_state.job_description,
                            job_title=st.session_state.job_title.strip() or "Target Role",
                            company_name=st.session_state.company_name.strip() or None,
                            mode=selected_mode,
                            ai_consent=ai_consent,
                            api_key_override=session_api_key.strip() or None,
                            model_override=session_model.strip() or None,
                        )
                    )
                    st.session_state.analysis_result = result
                    st.session_state.chat_history = []
                except (ConsentRequiredError, LLMServiceError) as exc:
                    st.session_state.ai_error = str(exc)

    if st.session_state.ai_error:
        st.error(f"AI Analysis could not complete: {st.session_state.ai_error}")
        if st.button("Switch to Rule-Based Demo Mode Now"):
            fallback_result = _run_async(
                analyze_resume_against_job(
                    resume_text=st.session_state.resume_text,
                    job_description=st.session_state.job_description,
                    job_title=st.session_state.job_title.strip() or "Target Role",
                    company_name=st.session_state.company_name.strip() or None,
                    mode="rule_based",
                    ai_consent=False,
                )
            )
            st.session_state.analysis_result = fallback_result
            st.session_state.ai_error = None
            st.rerun()

    result: AnalysisResponse | None = st.session_state.analysis_result
    if result:
        st.divider()
        st.header("Analysis Results Dashboard")

        mode_label = (
            "Rule-Based Demo Mode (Deterministic)"
            if result.analysis_mode == "rule_based"
            else f"AI-Powered Mode ({result.provider} / {result.model})"
        )
        st.info(f"**Analysis Source:** {mode_label} | **Target Role:** {result.job_title}")

        m1, m2, m3, m4 = st.columns(4)
        coverage_val = (
            f"{result.skill_coverage.percentage}%"
            if result.skill_coverage.available and result.skill_coverage.percentage is not None
            else "Unavailable"
        )
        m1.metric("Skill Coverage", coverage_val)
        m2.metric("Matched Required Skills", result.skill_coverage.matched_count)
        m3.metric("Missing Required Skills", len(result.missing_skills))
        m4.metric("Preferred Matches", len(result.preferred_skill_matches))

        st.caption(f"Calculation: `{result.skill_coverage.formula}` ({result.skill_coverage.label})")
        if result.skill_coverage.available and result.skill_coverage.percentage is not None:
            st.progress(min(max(result.skill_coverage.percentage / 100.0, 0.0), 1.0))

        c1, c2 = st.columns(2)
        with c1:
            st.subheader("Matching Required Skills & Evidence")
            if result.matching_skills:
                for item in result.matching_skills:
                    via = f" *(matched via `{item.matched_via}`)*" if item.matched_via else ""
                    st.markdown(f"- **{item.skill}**{via}: {item.evidence}")
            else:
                st.write("No required technical skills matched.")

            st.subheader("Preferred Skills Matched")
            if result.preferred_skill_matches:
                for pref in result.preferred_skill_matches:
                    st.markdown(f"- **{pref.skill}**: {pref.evidence}")
            else:
                st.write("None matched or none specified.")

        with c2:
            st.subheader("Missing Required Skills")
            if result.missing_skills:
                for skill in result.missing_skills:
                    st.markdown(f"- `{skill}`")
            else:
                st.success("All identifiable required skills matched!")

            st.subheader("Missing Preferred Skills")
            if result.missing_preferred_skills:
                st.write(", ".join(result.missing_preferred_skills))
            else:
                st.write("None.")

        st.subheader("Personalized Recommendations")
        for rec in result.recommendations:
            st.markdown(f"- **[{rec.priority}] {rec.skill}**: {rec.action} *({rec.reason})*")

        st.subheader("Learning Roadmap")
        for step in result.learning_roadmap:
            st.markdown(f"- **Week {step.week} — {step.topic}**: {step.task}")

        st.subheader("Honest Resume Improvement Suggestions")
        for imp in result.resume_improvements:
            st.markdown(f"- **{imp.section}**: {imp.suggestion}")

        st.subheader("Limitations & Transparency")
        for lim in result.limitations:
            st.markdown(f"- {lim}")

        json_str = json.dumps(result.model_dump(), indent=2)
        st.download_button(
            label="Download Structured JSON Report",
            data=json_str,
            file_name="careerlens_analysis.json",
            mime="application/json",
        )

        st.divider()
        st.subheader("AI Career Coach Chat (Requires Gemini API Key + Consent)")
        for msg in st.session_state.chat_history:
            with st.chat_message(msg["role"]):
                st.markdown(msg["content"])

        user_prompt = st.chat_input("Ask about tailoring bullets, interview prep, or closing gaps...")
        if user_prompt:
            if not (session_api_key.strip() or caps.ai_available):
                st.error("Enter a Gemini API key in the sidebar to chat with the AI model.")
            elif not ai_consent:
                st.error("Please check the Privacy Consent box in the sidebar first.")
            else:
                st.session_state.chat_history.append({"role": "user", "content": user_prompt})
                try:
                    chat_resp = _run_async(
                        chat_with_ai_coach(
                            messages=[ChatMessage(**m) for m in st.session_state.chat_history],
                            resume_text=st.session_state.resume_text,
                            job_description=st.session_state.job_description,
                            job_title=result.job_title,
                            analysis_context={
                                "skill_coverage": result.skill_coverage.model_dump(),
                                "missing_skills": result.missing_skills,
                            },
                            ai_consent=ai_consent,
                            api_key_override=session_api_key.strip() or None,
                            model_override=session_model.strip() or None,
                        )
                    )
                    st.session_state.chat_history.append(
                        {"role": "assistant", "content": chat_resp.reply}
                    )
                    st.rerun()
                except (ConsentRequiredError, LLMServiceError) as exc:
                    st.error(str(exc))


if __name__ == "__main__":
    main()
