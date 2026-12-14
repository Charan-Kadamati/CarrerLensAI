# 🔍 CareerLens AI — AI Resume & Job Description Analyzer

**Understand Your Resume. Bridge Your Skill Gaps.**

CareerLens AI is a full-stack candidate self-improvement platform that analyzes a resume against one or multiple target job descriptions to surface verified skill matches with resume evidence, missing required and preferred skills, qualification/experience comparisons, transparent **Skill Coverage**, interactive resume highlighting, and a weekly learning roadmap.

> 🛡️ **Ethical Scope:** CareerLens AI is designed strictly as a **candidate self-improvement tool**, not an automated hiring, candidate-ranking, or black-box ATS prediction system.

---

## 📸 Website Previews

| Landing Page (`1440×900`) | Single-Role Results (`1440×900`) |
| :---: | :---: |
| ![CareerLens AI Landing Page](docs/screenshots/landing-desktop.png) | ![CareerLens AI Results Dashboard](docs/screenshots/results-desktop.png) |

| Multi-Role Comparison (`1440×900`) | Mobile Responsive View (`390×844`) |
| :---: | :---: |
| ![CareerLens AI Multi-Role Comparison](docs/screenshots/multi-role-desktop.png) | ![CareerLens AI Mobile Results](docs/screenshots/results-mobile.png) |

---

## ✨ Key Features

- 📄 **Multi-Format In-Memory Resume Parsing**: Drag-and-drop upload for **PDF**, **DOCX** (paragraphs + tables), and **TXT** files (up to 3 MB), plus manual text pasting. Rejects empty, oversized, corrupted, unsupported, password-protected, and image-only scanned PDFs with clear recovery guidance (no heavyweight OCR bloat, zero disk persistence).
- 🔄 **Persistent Workspace Across Navigation**: Uploaded files, extracted text, job descriptions, comparison selections, and analysis reports stay intact in memory when navigating between **Overview** and **Workspace**.
- 💼 **Rich Job Description Workspace**: Job title, optional company name, character counter, clear action, and 5 built-in sample role presets (**AI Engineer**, **Software Developer**, **Data Analyst**, **Backend Developer**, **Machine Learning Engineer**).
- 🧭 **Multi-Role Comparison Mode**: Evaluate one resume side-by-side against 2–4 roles simultaneously and automatically pinpoint high-leverage missing skills that unlock multiple roles at once.
- ⚡ **Dual Analysis Modes + Fast BYOK AI Assistant**:
  - **Rule-Based Demo Mode (Default, Free / No API Key)**: Deterministic skill extraction, alias normalization (`JS` → `JavaScript`, `Postgres` → `PostgreSQL`, `ML` → `Machine Learning`, `RESTful API` → `REST API`), boundary-safe matching (`Java` ≠ `JavaScript`, `Node.js` ≠ `JS`), evidence quotes, and template roadmaps.
  - **AI-Powered Mode & Floating AI Assistant Bubble**: Supports Google Gemini (`ThinkingConfig(thinking_budget=0)` for rapid structured JSON), Anthropic Claude, and OpenAI ChatGPT with automatic provider/model detection from session API keys, native async execution, PII redaction, prompt-injection delimiters, explicit consent, and graceful fallback on failure.
- 🎯 **Interactive Evidence & Action Plan**:
  - **Transparent Skill Coverage**: Deterministic formula `(matched required skills / total unique required skills) × 100` (`Unavailable` when zero required skills exist).
  - **Skill Category Radar & Domain Filter**: Inspect alignment across Languages, Frameworks, Databases, AI & ML, Cloud, DevOps, and Dev Tools.
  - **Resume Evidence Highlighter**: Highlights matched skill phrases directly inside your extracted resume text.
  - **Interactive Learning Roadmap Checklist**: Week-by-week progress persisted in `localStorage` with `roadmap.md`, JSON export, copy JSON, and printable report support.
- 📊 **Interactive Next.js Dashboard + Streamlit Companion**: Modern dark/light Next.js App Router frontend plus a standalone Streamlit app (`streamlit_app.py`) sharing the exact same Python analysis core.

---

## 🛠️ Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn-style UI primitives, Lucide React, Recharts
- **Backend**: Python 3.14, FastAPI, Pydantic v2, PyPDF, python-docx, python-multipart, httpx, `google-genai`, pytest
- **Companion UI**: Streamlit (`requirements-streamlit.txt`, isolated from Vercel backend dependencies)
- **QA & CI**: GitHub Actions workflow running `pytest`, `tsc --noEmit`, `eslint`, and Playwright E2E across desktop & mobile viewports
- **Deployment Target**: Two independent Vercel projects connected to one GitHub repository (Next.js frontend + FastAPI Python Fluid Compute backend)

---

## 🏗️ Architecture Diagram

```mermaid
flowchart LR
    U[Next.js Frontend] -->|HTTP / Multipart| API[FastAPI backend/app.py]
    ST[Streamlit App streamlit_app.py] -->|Shared Python Services| ORCH[Analyzer Orchestrator]
    API --> ROUTES[Routes backend/routes/analysis.py]
    ROUTES --> PARSER[Document Parser]
    ROUTES --> ORCH
    ORCH --> EXT[Skill & Requirement Extractor]
    ORCH --> MATCH[Deterministic Skill Coverage & Matcher]
    ORCH --> LLM[Configurable LLM Service]
    LLM --> GENAI[Google GenAI / OpenAI-Compatible]
    MATCH --> PYD[Pydantic v2 Validation]
    LLM --> PYD
    PYD -->|Structured JSON| ROUTES
```

---

## 📁 Project Structure

```text
careerlens-ai/
├── .github/workflows/        # CI pipeline (pytest, tsc, eslint, Playwright E2E)
├── frontend/
│   ├── app/                  # Next.js App Router pages (/, /analyze)
│   ├── components/
│   │   ├── ai/               # Floating AI Assistant bubble & session context
│   │   ├── dashboard/        # Results dashboard, multi-role comparison, charts, highlighter
│   │   ├── landing/          # Interactive role explorer & FAQ accordion
│   │   ├── layout/           # Responsive navbar & footer
│   │   ├── ui/               # Reusable accessible UI primitives
│   │   └── workspace/        # Resume uploader & job description input panel
│   ├── hooks/                # Theme synchronization hook
│   ├── lib/                  # Typed API client & formatting helpers
│   ├── tests/e2e/            # Playwright desktop & mobile E2E suite
│   ├── types/                # TypeScript interfaces matching Pydantic schemas
│   ├── public/               # Static assets
│   ├── package.json
│   └── .env.example
├── backend/
│   ├── app.py                # FastAPI entrypoint (Vercel + Uvicorn)
│   ├── routes/               # /health, /api/sample, /api/extract-resume, /api/analyze, /api/analyze-file, /api/compare-roles, /api/chat
│   ├── services/             # document_parser, skill_extractor, skill_matcher, llm_service, analyzer
│   ├── schemas/              # Pydantic v2 models
│   ├── prompts/              # Modular injection-resistant prompt templates
│   ├── data/                 # Curated skill catalog & synthetic sample datasets
│   ├── tests/                # Pytest unit & ASGI integration tests
│   ├── requirements.txt      # Production Vercel backend dependencies
│   ├── requirements-dev.txt  # Test dependencies (pytest)
│   ├── vercel.json           # Fluid Compute & bundle exclusions
│   └── .env.example
├── samples/                  # Synthetic sample resume (TXT, PDF, DOCX), sample JD, sample output
├── docs/
│   ├── screenshots/          # Captured desktop & mobile UI previews
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DEPLOYMENT.md
│   └── INTERVIEW_GUIDE.md
├── streamlit_app.py
├── requirements-streamlit.txt
├── .gitignore
├── LICENSE
└── README.md
```

---

## Environment Variables

### Backend (`backend/.env`)
```env
LLM_PROVIDER=none
GEMINI_API_KEY=
GEMINI_MODEL=
OPENAI_COMPAT_BASE_URL=
OPENAI_COMPAT_API_KEY=
OPENAI_COMPAT_MODEL=
ALLOWED_ORIGINS=http://localhost:3000
MAX_FILE_SIZE_BYTES=3145728
MAX_TEXT_LENGTH=40000
LLM_TIMEOUT_SECONDS=30
```

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## Local Setup & Execution

### 1. FastAPI Backend
```bash
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r backend/requirements.txt -r backend/requirements-dev.txt
cd backend
uvicorn app:app --reload --port 8000
```
- Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`

### 2. Next.js Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

### 3. Streamlit Companion App
```bash
pip install -r requirements-streamlit.txt
streamlit run streamlit_app.py
```

---

## 🧪 Running Tests & Quality Checks

```bash
# Backend unit + ASGI API tests (32 tests)
.\.venv\Scripts\python.exe -m pytest backend/tests -v

# Frontend TypeScript, ESLint, and production build
cd frontend
npx tsc --noEmit
npm run lint
npm run build

# End-to-End Playwright visual & functional suite (8 tests: desktop & mobile)
npx playwright test
```

---

## 🔌 API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health and available modes (no secrets exposed) |
| `GET` | `/api/sample` | Synthetic sample resume and 5 sample job descriptions |
| `POST` | `/api/extract-resume` | In-memory PDF, DOCX, or TXT text extraction |
| `POST` | `/api/analyze` | JSON analysis of resume text vs. job description |
| `POST` | `/api/analyze-file` | Multipart upload + end-to-end analysis |
| `POST` | `/api/compare-roles` | Multi-role side-by-side comparison & shared gaps |
| `POST` | `/api/chat` | Context-grounded AI coaching chat endpoint |

See [docs/API.md](docs/API.md) for full request/response contracts and error codes.

---

## Sample Input & Actual Generated Output

- **Sample Resume**: [samples/sample_resume_ai_engineer.txt](samples/sample_resume_ai_engineer.txt) (also bundled as `.pdf` and `.docx`)
- **Sample Job Description**: [samples/sample_jd_ai_engineer.txt](samples/sample_jd_ai_engineer.txt)

Excerpt of actual generated output from [samples/sample_output_ai_engineer.json](samples/sample_output_ai_engineer.json):

```json
{
  "analysis_mode": "rule_based",
  "job_title": "AI Engineer",
  "company_name": "NovaMind AI (Sample)",
  "skill_coverage": {
    "percentage": 92.3,
    "available": true,
    "matched_count": 12,
    "required_count": 13,
    "formula": "(12 / 13) × 100 = 92.3%",
    "label": "Skill Coverage"
  },
  "missing_skills": ["CI/CD"],
  "preferred_skill_matches": [
    {
      "skill": "TypeScript",
      "evidence": "Developed React and TypeScript dashboard components consuming REST API endpoints."
    }
  ]
}
```

---

## ▲ Vercel Deployment Instructions

CareerLens AI deploys as **two separate Vercel projects** from the same GitHub repository:

1. **Backend Project**: Root Directory `backend`, Framework Preset `FastAPI`, entrypoint `app.py`. Set `LLM_PROVIDER=none` (or configure `gemini`) and `ALLOWED_ORIGINS` to your deployed frontend URL.
2. **Frontend Project**: Root Directory `frontend`, Framework Preset `Next.js`. Set `NEXT_PUBLIC_API_URL` to your deployed backend URL.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for complete step-by-step instructions.

---

## 🔒 Privacy & Security Considerations

- **No Persistent Resume Storage**: Uploaded files are processed solely in memory via `io.BytesIO` and discarded after the request returns.
- **PII Redaction & Consent Gate**: Before any optional external LLM call, emails, phone numbers, and profile URLs are masked (`redact_pii_for_llm`), and explicit user consent (`ai_consent=true`) is enforced server-side.
- **Prompt-Injection Defenses**: Documents are enclosed in `<untrusted_resume_text>` and `<untrusted_job_description>` delimiters with explicit instructions to ignore embedded directives.
- **Upload & Abuse Safeguards**: 3 MB file size cap, strict extension/magic-header checks, bounded upload streaming, text length limits, LLM timeouts, and restricted CORS (`ALLOWED_ORIGINS`).

---

## 📌 Known Limitations & Future Improvements

### Known Limitations
- **Curated Dictionary Scope (Demo Mode)**: Rule-based mode detects skills registered in `backend/data/skills_catalog.py`; uncommon or domain-specific tools require AI mode or catalog expansion.
- **No OCR for Scanned PDFs**: Image-only PDFs without extractable text are rejected with guidance to paste text manually rather than bundling heavy OCR dependencies.
- **Browser-Memory Sessions**: Refreshing the browser clears results (use **Export -> Download JSON**, **Export roadmap.md**, or **Print Report** to save a copy).

### Future Improvements
- Expanded skill taxonomy and optional local embedding similarity scoring as a transparent secondary signal.
- Support for comparing custom pasted job descriptions side-by-side inside Multi-Role Comparison mode.

---

## 📄 License

Licensed under the [MIT License](LICENSE).
