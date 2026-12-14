# CareerLens AI — Technical Interview Preparation Guide

This guide is grounded strictly in the implemented CareerLens AI source code so you can explain every design decision, algorithm, safeguard, and trade-off accurately during technical interviews.

---

## 1. Project Explanation Scripts

### 60-Second Pitch
> "I built **CareerLens AI**, a full-stack candidate self-improvement tool that analyzes a resume against a target job description to surface verified skill matches, missing requirements, and a prioritized learning roadmap.
>
> Rather than acting as an opaque ATS score predictor, it calculates a transparent **Skill Coverage** percentage deterministically in Python—matching normalized required skills against extracted resume skills with supporting evidence quotes.
>
> The backend is built with **FastAPI** and **Pydantic v2**, supporting in-memory PDF, DOCX, and TXT extraction with strict 3 MB validation, plus a dual-mode analysis pipeline: a zero-cost **Rule-Based Demo Mode** that works without an API key, and an optional **AI-Powered Mode** using the Google GenAI SDK with structured JSON outputs, PII redaction, and prompt-injection defenses. On the frontend, I built a responsive **Next.js App Router** dashboard with **TypeScript**, **Tailwind CSS**, and **Recharts**, alongside a **Streamlit** app that reuses the exact same Python analysis modules."

### 2-Minute Deep Dive
> "CareerLens AI solves a common problem for job seekers: generic resume feedback rarely explains *why* a requirement matched or how to bridge the exact gaps for a target role.
>
> On the backend in `backend/`, I separated document parsing, skill extraction, deterministic matching, LLM orchestration, and FastAPI routing into clean modules. When a user uploads a PDF, DOCX, or TXT file—up to a 3 MB limit to stay safely within Vercel Function's 4.5 MB payload cap—`document_parser.py` reads it strictly in memory without writing to disk. It rejects corrupted, encrypted, oversized, or image-only scanned PDFs with actionable messages instead of adding heavy OCR dependencies.
>
> Next, `skill_extractor.py` and `skills_catalog.py` normalize skills and aliases using boundary-safe regex matching—so `JS` maps to `JavaScript`, `Postgres` maps to `PostgreSQL`, and `Java` is never confused with `JavaScript`. Then `skill_matcher.py` computes **Skill Coverage** as `(matched required skills / total unique required skills) × 100`, handling zero-requirement job descriptions safely without division by zero.
>
> For AI mode, `llm_service.py` uses the `google-genai` SDK (or an OpenAI-compatible HTTP endpoint via `httpx`) with modular prompt templates in `prompts/templates.py`. Before any external call, the system requires explicit user consent and redacts emails, phone numbers, and profile URLs. Both AI and rule-based outputs are validated by Pydantic v2 schemas in `schemas/analysis.py`, and even in AI mode, the Skill Coverage percentage is recomputed deterministically in Python. If an AI call times out or returns malformed JSON, the API returns a structured error with `fallback_available: true` so the user can switch immediately to Rule-Based Demo Mode.
>
> The UI is served via Next.js (`frontend/`) and a standalone `streamlit_app.py` sharing the same backend services, tested with `pytest`, TypeScript checks, ESLint, and production builds, and structured for independent Next.js and FastAPI deployments on Vercel."

---

## 2. Core Technical Concepts Explained from the Codebase

### Project Objective
CareerLens AI is a candidate self-improvement tool—never an automated hiring, candidate-ranking, or ATS pass-probability predictor. It shows candidates what skills are evidenced in their resume, what required or preferred skills are missing, and how to learn those skills honestly.

### Complete Application Architecture
- **Frontend (`frontend/`)**: Next.js App Router, TypeScript, Tailwind CSS, shadcn-style UI primitives, Lucide icons, and Recharts circular chart. Communicates with FastAPI over `NEXT_PUBLIC_API_URL` (`frontend/lib/api.ts`).
- **Backend (`backend/`)**:
  - `app.py`: Exports FastAPI `app`, loads `.env`, configures restricted CORS via `ALLOWED_ORIGINS`.
  - `routes/analysis.py`: Implements `GET /health`, `GET /api/sample`, `POST /api/extract-resume`, `POST /api/analyze`, and `POST /api/analyze-file`.
  - `services/document_parser.py`: In-memory extraction and validation for PDF (`pypdf`), DOCX (`python-docx`), and TXT.
  - `services/skill_extractor.py`: Boundary-safe skill extraction, inline/section JD requirement splitting, and `redact_pii_for_llm`.
  - `services/skill_matcher.py`: Alias deduplication, deterministic Skill Coverage math, qualification/experience comparison, and roadmap/recommendation generation.
  - `services/llm_service.py`: Configurable adapter (`none`, `gemini`, `openai_compatible`) with timeouts and Pydantic validation.
  - `services/analyzer.py`: Shared orchestrator called by both FastAPI routes and `streamlit_app.py`.

### Why Python and FastAPI Were Chosen
- Python has mature, lightweight document parsing libraries (`pypdf`, `python-docx`), official GenAI SDK support (`google-genai`), and native compatibility with Streamlit.
- FastAPI provides async request handling, automatic OpenAPI/Swagger documentation at `/docs`, native Pydantic v2 request/response validation, and zero-config deployment on Vercel Python Fluid Compute.

### How the Resume Is Extracted
- `routes/analysis.py` reads uploads via `_read_upload_bounded()` up to `max_bytes + 1` to avoid reading unbounded payloads into memory.
- `document_parser.py` validates extension (`.pdf`, `.docx`, `.txt`), non-empty size, and `<= 3 MB`.
- PDFs check `%PDF` header, `reader.is_encrypted`, and extract page text; fewer than 30 characters raises `SCANNED_OR_EMPTY_PDF` guiding the user to paste text rather than bundling heavyweight OCR.
- DOCX extracts both `doc.paragraphs` and `doc.tables` (since multi-column resumes often store skills inside Word tables).
- TXT blocks binary null bytes and decodes UTF-8 / CP1252 / Latin-1 fallbacks.

### How Structured Prompts Work
- `backend/prompts/templates.py` separates `SYSTEM_INSTRUCTIONS` from modular task prompts (resume extraction, job requirement extraction, skill matching, experience comparison, recommendations, resume improvements, learning roadmap).
- Documents are wrapped in `<untrusted_resume_text>` and `<untrusted_job_description>` XML-style tags, with explicit rules to ignore prompt injections, avoid protected characteristics, never invent skills, and never recommend fabricating experience.

### How the LLM API Works
- Configured via `LLM_PROVIDER` (`none`, `gemini`, `openai_compatible`), `GEMINI_API_KEY`, `GEMINI_MODEL`, and `LLM_TIMEOUT_SECONDS`.
- `get_provider_capabilities()` exposes mode availability via `/health` without leaking API keys.
- `_call_gemini` uses `google.genai.Client` with `GenerateContentConfig(response_mime_type="application/json", response_schema=AnalysisResponse, temperature=0.2)` wrapped in `asyncio.wait_for(asyncio.to_thread(...), timeout=timeout_seconds)`.

### How JSON Validation Works
- Every analysis response is validated through `AnalysisResponse` in `backend/schemas/analysis.py` (Pydantic v2).
- `_parse_and_validate_ai_payload` strips optional markdown code fences, parses JSON, runs `AnalysisResponse.model_validate()`, and catches `json.JSONDecodeError` (`MALFORMED_AI_JSON`) and `ValidationError` (`INVALID_AI_SCHEMA`) cleanly.

### How Matching Skills Are Identified
- `backend/data/skills_catalog.py` defines canonical skills and aliases.
- `skill_extractor.py` compiles boundary-safe patterns (`(?<![A-Za-z0-9_])...(?![A-Za-z0-9_+#])`) sorted longest-first so `RESTful API` matches before `REST`, `PostgreSQL` does not falsely trigger `SQL`, `Java` never matches `JavaScript`, and case-sensitive short tokens like `Go`, `R`, and `REST` do not match everyday English words (`"go"`, `"rest"`).

### How Skill Coverage Is Calculated
- `calculate_skill_coverage()` normalizes and deduplicates both resume skills and required job skills (`deduplicate_normalized_skills`).
- Formula: `(matched_count / required_count) * 100`, rounded to 1 decimal place.
- If `required_count == 0`, it returns `available=False`, `percentage=None`, and a human-readable `"Unavailable"` formula rather than dividing by zero.
- Even in AI mode, `skill_coverage` is recomputed deterministically in Python from the normalized skill lists.

### How Frontend Communicates with Backend & How Streamlit Works
- `frontend/lib/api.ts` calls `NEXT_PUBLIC_API_URL` endpoints (`fetchHealth`, `fetchSampleData`, `extractResumeFile`, `analyzeResumeText`, `analyzeResumeFile`) and parses structured `ErrorDetail` payloads into `ApiClientError`.
- `streamlit_app.py` adds `backend/` to `sys.path` and calls `extract_resume_from_bytes`, `get_provider_capabilities`, and `analyze_resume_against_job` directly in Python—sharing 100% of the core logic with zero duplication.

### How Errors & Personal Information Are Handled
- Errors map to clear HTTP codes (`400`, `413`, `422`, `502`, `503`, `504`) with `fallback_available` flags so users can fall back to Rule-Based Demo Mode if AI fails.
- Privacy protections: zero permanent file storage, no logging of raw resumes or API keys, `redact_pii_for_llm` removes emails/phones/social URLs before AI transmission, explicit `ai_consent` checkbox required for AI mode, and `ALLOWED_ORIGINS` restricts CORS.

---

## 3. 30 Technical Interview Questions & Answers

1. **What problem does CareerLens AI solve?**
   It helps candidates transparently compare their resume against a job description, see exact skill evidence, identify missing required vs. preferred skills, and get an actionable learning roadmap.
2. **Why is CareerLens AI framed as a self-improvement tool instead of an ATS predictor?**
   Real ATS systems vary widely and don't publish proprietary scoring weights. Framing the metric honestly as **Skill Coverage** prevents misleading "hiring probability" claims while giving candidates concrete, actionable feedback.
3. **Why did you separate `services/` from `routes/`?**
   So core parsing, extraction, matching, and LLM orchestration stay framework-agnostic and are reused identically by both FastAPI and `streamlit_app.py` without duplicating logic.
4. **How are uploaded files processed without server disk storage?**
   `_read_upload_bounded` reads bytes into memory up to `MAX_FILE_SIZE_BYTES + 1`, and `extract_resume_from_bytes` wraps those bytes in `io.BytesIO` for `pypdf` and `python-docx`.
5. **Why did you set a 3 MB file size limit?**
   Vercel Functions enforce a 4.5 MB request/response payload ceiling. A 3 MB limit leaves safe headroom for multipart boundaries and form fields.
6. **How do you handle scanned image-only PDFs?**
   If `pypdf` extracts fewer than 30 characters from an unencrypted PDF, `document_parser.py` raises `SCANNED_OR_EMPTY_PDF` explaining the lack of OCR and guiding the user to the manual text paste tab.
7. **Why does your DOCX parser iterate over both `doc.paragraphs` and `doc.tables`?**
   Many resume templates use invisible Word tables for two-column layouts. Reading only `doc.paragraphs` would silently miss skills or experience stored inside table cells.
8. **How do you prevent `Java` from matching `JavaScript`?**
   `skill_extractor.py` compiles regexes with negative lookbehind/lookahead character boundaries (`(?<![A-Za-z0-9_])` and `(?![A-Za-z0-9_+#])`), so `Java` will not match when immediately followed by `S`.
9. **How do you handle special-character skills like `C++`, `C#`, and `.NET`?**
   Standard `\b` word boundaries fail on `+`, `#`, and `.`. Custom lookaround assertions avoid breaking on punctuation while keeping `C++` and `C#` distinct.
10. **Why are tokens like `Go`, `R`, and `REST` matched case-sensitively?**
    Case-insensitive matching would trigger false positives on ordinary English words like `"go to"`, `"for the rest of"`, or lowercase `"r"`. Case-sensitive matching avoids that noise.
11. **How do you prevent `PostgreSQL` from falsely counting as standalone `SQL`?**
    Even though `"SQL"` is a substring of `"PostgreSQL"`, the extractor checks a standalone `SQL` boundary pattern so `PostgreSQL` only matches `PostgreSQL` unless `SQL` also appears independently.
12. **How is Skill Coverage calculated?**
    `Skill Coverage = (Number of matched required skills / Total unique required skills) × 100`, computed deterministically in `calculate_skill_coverage` after alias normalization and deduplication.
13. **What happens if a job description has no identifiable required skills?**
    Instead of dividing by zero, `calculate_skill_coverage` returns `available: false`, `percentage: null`, and displays `"Unavailable"` in the UI.
14. **How do you distinguish required skills from preferred skills in a job description?**
    `_split_sections` splits headings like `Required Skills:` vs `Preferred Skills:` / `Nice to have:`, and `_split_inline_clauses` splits single-line paragraphs at sentence/colon boundaries so inline `Preferred:` clauses don't overwrite `Required:` clauses.
15. **What happens if a job description lists duplicate skills (e.g., `Python` and `python3`)?**
    `deduplicate_normalized_skills` normalizes aliases to canonical names first and deduplicates case-insensitively before counting `required_count`.
16. **How does Rule-Based Demo Mode work without an API key?**
    When `LLM_PROVIDER=none`, `analyzer.py` routes to `run_rule_based_analysis`, which runs deterministic extraction, coverage calculation, qualification/experience comparison, and catalog-backed roadmap generation locally.
17. **How is Gemini integrated in AI mode?**
    `llm_service.py` uses the official `google-genai` SDK (`google.genai.Client`) with `response_mime_type="application/json"` and `response_schema=AnalysisResponse` so outputs conform to the Pydantic model.
18. **Why do you still recompute `skill_coverage` in Python even in AI mode?**
    LLMs are probabilistic and can miscount ratios. Recomputing `skill_coverage` in Python guarantees exact, auditable arithmetic across both modes.
19. **How do you defend against prompt injection in uploaded resumes?**
    System instructions tell the model to treat `<untrusted_resume_text>` and `<untrusted_job_description>` strictly as untrusted data, ignore embedded instructions, and never invent skills.
20. **How do you protect candidate PII before sending data to an external LLM?**
    `redact_pii_for_llm` masks email addresses, phone numbers, and LinkedIn/GitHub/social profile URLs, and `analyzer.py` enforces an explicit `ai_consent=True` flag.
21. **What happens if the LLM times out or returns invalid JSON?**
    `llm_service.py` wraps calls in `asyncio.wait_for` (`LLM_TIMEOUT_SECONDS`) and validates outputs with Pydantic. Failures raise `LLMServiceError` with `fallback_available: true`, returning HTTP `504` or `502` so the UI offers a one-click switch to Rule-Based Mode instead of faking AI output.
22. **Why is `GEMINI_MODEL` configured via an environment variable instead of hardcoded?**
    So operators can select or update supported Gemini models without modifying source code or shipping stale model identifiers.
23. **How does `/health` report AI readiness securely?**
    `get_provider_capabilities()` checks whether `LLM_PROVIDER` and its required env vars are non-empty and returns booleans and provider/model names—never key values.
24. **How do you test LLM integration without calling external APIs in CI?**
    `backend/tests/test_api.py` uses `monkeypatch.setattr` to mock `services.llm_service._call_gemini` for success, timeout (`504`), and malformed JSON (`MALFORMED_AI_JSON`) scenarios.
25. **Why did you use `httpx.ASGITransport` in FastAPI integration tests?**
    `httpx.AsyncClient(transport=httpx.ASGITransport(app=app))` tests the full ASGI stack—routing, multipart upload parsing, validation, and error codes—in-process without network sockets.
26. **How does the Next.js frontend prevent rendering fake or stale charts?**
    `ResultsDashboard` renders only when `result` is returned by `/api/analyze` or `/api/analyze-file`, and `SkillCoverageChart` uses Recharts `PieChart` directly bound to `result.skill_coverage`.
27. **Why is `<Suspense>` used around `useSearchParams()` in `frontend/app/analyze/page.tsx`?**
    Next.js App Router requires client components calling `useSearchParams()` to be wrapped in `<Suspense>` so static prerendering during `next build` succeeds cleanly.
28. **How did you configure CORS for Vercel deployment?**
    `backend/app.py` parses a comma-separated `ALLOWED_ORIGINS` env variable, restricting allowed origins, methods (`GET`, `POST`, `OPTIONS`), and headers rather than using wildcard `*` in production.
29. **Why are `frontend` and `backend` deployed as two separate Vercel projects?**
    It matches Vercel's framework presets cleanly (`Next.js` for `frontend` and `FastAPI` for `backend`), isolates dependencies (`package.json` vs `requirements.txt`), and scales each layer independently.
30. **What are the current limitations of CareerLens AI and how would you extend it?**
    Rule-based mode only detects skills present in `skills_catalog.py`, scanned image-only PDFs require manual pasting (no OCR), and there is no persistent history. Future improvements include expanding the skill taxonomy, adding semantic embedding retrieval as an optional local scorer, and supporting side-by-side multi-role comparisons.
