# CareerLens AI — Architecture Documentation

## 1. Overview

CareerLens AI is a candidate self-improvement platform that analyzes a resume against a target job description to identify matched skills with supporting evidence, missing required and preferred skills, qualification/experience gaps, transparent Skill Coverage, and an actionable learning roadmap.

It is intentionally designed as a **candidate self-improvement tool**, not an automated hiring or candidate-ranking system.

## 2. System Architecture Diagram

```mermaid
flowchart LR
    U[User Browser / Next.js UI] -->|Multipart Upload / JSON| API[FastAPI App backend/app.py]
    ST[Streamlit UI streamlit_app.py] -->|Direct Python Import| ORCH
    API --> ROUTES[Routes backend/routes/analysis.py]
    ROUTES --> PARSER[Document Parser backend/services/document_parser.py]
    ROUTES --> ORCH[Analyzer Orchestrator backend/services/analyzer.py]
    ORCH --> EXT[Skill & Requirement Extractor backend/services/skill_extractor.py]
    ORCH --> MATCH[Rule-Based Matcher & Coverage Engine backend/services/skill_matcher.py]
    ORCH --> LLM[Configurable LLM Adapter backend/services/llm_service.py]
    LLM -->|Redacted Text + Modular Prompts| PROMPTS[Prompt Templates backend/prompts/templates.py]
    LLM -->|Optional SDK / HTTP| GENAI[Google GenAI / OpenAI-Compatible]
    MATCH --> SCHEMA[Pydantic v2 Validation backend/schemas/analysis.py]
    LLM --> SCHEMA
    SCHEMA -->|Structured JSON| ROUTES
```

## 3. Core Architectural Principles

1. **Separation of Concerns**:
   - `backend/routes/analysis.py` handles HTTP transport, file upload buffering, status codes, and error mapping.
   - `backend/services/` contains all pure document parsing, extraction, matching, LLM orchestration, and coverage math, allowing `streamlit_app.py` to reuse the exact same analysis pipeline without code duplication.
   - `backend/schemas/analysis.py` defines strict Pydantic v2 contracts shared across deterministic and AI analysis modes.
2. **In-Memory Document Isolation**:
   - Uploaded PDF, DOCX, and TXT resumes are read up to `MAX_FILE_SIZE_BYTES` (default 3 MB) strictly into memory (`io.BytesIO`), parsed, analyzed, and discarded immediately after the HTTP response.
   - No database, vector store, or local disk upload directory is used.
3. **Deterministic Skill Coverage**:
   - Required skill coverage is always computed deterministically in Python (`calculate_skill_coverage`), even when AI mode is active.
   - Skills are normalized via `backend/data/skills_catalog.py` using boundary-safe token matching so `Java` and `JavaScript` are never conflated, and `PostgreSQL` does not falsely trigger standalone `SQL`.
4. **Controlled Dual-Mode AI**:
   - `LLM_PROVIDER=none` runs 100% locally in Rule-Based Demo Mode with zero external dependencies or API keys.
   - When `LLM_PROVIDER=gemini` or `openai_compatible` is configured with explicit user consent, direct identifiers (emails, phone numbers, social profile URLs) are redacted via `redact_pii_for_llm` before transmission.
   - Provider errors, timeouts, or malformed JSON responses never fabricate AI output; the API returns a structured error (`fallback_available: true`) so the UI prompts the user to switch to Rule-Based Demo Mode.
