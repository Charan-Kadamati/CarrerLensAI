# 🔍 CareerLens AI

### AI-Powered Resume & Job Description Analyzer

A full-stack AI application that compares resumes against job descriptions, identifies skill gaps, highlights supporting resume evidence, and generates personalized learning roadmaps.

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel)

<!-- Add your verified live demo URL here after deployment. -->

> Try the default rule-based analysis mode without an AI API key.

## 📸 Application Preview

### 🏠 Landing Page

<p align="center">
  <img src="docs/screenshots/landing-desktop.png" alt="CareerLens AI Landing Page" width="100%" />
</p>

### 📊 Analysis Dashboard

<p align="center">
  <img src="docs/screenshots/results-desktop.png" alt="Resume Analysis Dashboard" width="100%" />
</p>

### 🎯 Multi-Role Comparison

<p align="center">
  <img src="docs/screenshots/multi-role-desktop.png" alt="Multi-Role Comparison Dashboard" width="100%" />
</p>

### 📱 Mobile Experience

<p align="center">
  <img src="docs/screenshots/results-mobile.png" alt="Mobile Responsive Dashboard" width="280" />
</p>

## ✨ Key Features

- **Resume parsing:** PDF, DOCX and TXT support with in-memory processing.
- **Skill gap analysis:** Required and preferred skills, missing skills and evidence highlighting.
- **Dual analysis modes:** Free deterministic matching and optional Gemini, OpenAI or Claude integration.
- **Multi-role comparison:** Compare up to four roles and identify shared skill gaps.
- **Personalized learning roadmap:** Weekly action plans with progress tracking.
- **AI career assistant:** Context-aware career guidance.
- **Interactive dashboard:** Responsive charts, dark/light themes and JSON, Markdown and printable exports.

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, Recharts |
| Backend | Python, FastAPI, Pydantic |
| Generative AI | Gemini, OpenAI, Anthropic Claude |
| Document processing | PyPDF, python-docx |
| Companion UI | Streamlit |
| Testing & CI | Pytest, Playwright, ESLint, GitHub Actions |
| Deployment target | Vercel |

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[Next.js Frontend] -->|REST API| B[FastAPI Backend]
    B --> C[Document Parser]
    C --> D[Analysis Engine]
    B --> D
    S[Streamlit Companion] --> D
    D --> E[Skill Extraction and Matching]
    D --> F[Optional LLM Service]
    E --> G[Pydantic Validation]
    F --> G
    G --> H[Structured Analysis Results]
```

## 🧠 Engineering Highlights

- Alias normalization and boundary-aware skill matching (Java ≠ JavaScript).
- Deterministic skill coverage with supporting resume evidence.
- Asynchronous LLM integration with rule-based fallback.
- Modular Python services shared by FastAPI and Streamlit.
- Structured responses validated using Pydantic.
- PII redaction, explicit AI consent and prompt-injection safeguards.

### Example Analysis

**Skill Coverage = (Matched Required Skills / Total Unique Required Skills) × 100**

| Metric | Synthetic sample result |
|---|---|
| Target role | AI Engineer |
| Required skills | 13 |
| Matched skills | 12 |
| Skill coverage | 92.3% |
| Missing skill | CI/CD |

[View sample JSON output](samples/sample_output_ai_engineer.json)

Skill Coverage measures documented skill alignment, not hiring probability or ATS ranking. Coverage is unavailable when no required skills are identified.

## 📁 Project Structure

```text
careerlens-ai/
├── frontend/           # Next.js application
├── backend/            # FastAPI and analysis services
├── docs/               # Architecture, API and deployment guides
├── samples/            # Synthetic sample data
├── .github/workflows/  # CI pipeline
├── streamlit_app.py    # Companion application
└── README.md
```

## 🚀 Getting Started

### Backend

From the repository root:

```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend
uvicorn app:app --reload --port 8000
```

### Frontend

In a separate terminal, from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8000` in `frontend/.env.local` and `LLM_PROVIDER=none` and `ALLOWED_ORIGINS=http://localhost:3000` in `backend/.env`.

- Application: http://localhost:3000
- Swagger API: http://localhost:8000/docs

## 🧪 Testing & CI

The project documents 32 backend tests and 8 Playwright E2E tests, alongside TypeScript and ESLint checks in GitHub Actions.

```bash
# From repository root
pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -v

# Frontend
cd frontend
npx tsc --noEmit
npm run lint
npm run build
npx playwright test
```

## 🔒 Privacy & Responsible AI

Resume files are processed in memory without persistent file storage. Optional external AI processing requires consent and includes PII masking. Scanned image-only PDFs require manually supplied text.

CareerLens AI is a candidate self-improvement tool, not an automated hiring or candidate-ranking system.

## 📚 Documentation & Deployment

- [System Architecture](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Vercel Deployment Guide](docs/DEPLOYMENT.md)

## 📄 License

[MIT License](LICENSE)
