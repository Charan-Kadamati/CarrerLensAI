# 🔍 CareerLens AI

### AI-Powered Resume & Job Description Analyzer

CareerLens AI is a full-stack AI application that analyzes resumes against job descriptions, identifies skill gaps, provides evidence-based skill matching, and generates personalized learning roadmaps.

Built with **Next.js, FastAPI, Python, and Generative AI**, the platform helps candidates understand their job readiness through transparent and actionable insights.

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

## 🌐 Live Demo

**[Launch CareerLens AI](YOUR_VERCEL_URL)**

> Try the rule-based analysis mode without an API key.

---

## 📸 Application Preview

| Landing Page | Analysis Dashboard |
| :---: | :---: |
| ![Landing](docs/screenshots/landing-desktop.png) | ![Dashboard](docs/screenshots/results-desktop.png) |

| Multi-Role Comparison | Mobile Experience |
| :---: | :---: |
| ![Comparison](docs/screenshots/multi-role-desktop.png) | ![Mobile](docs/screenshots/results-mobile.png) |

---

## ✨ Key Features

- 📄 **Resume Parsing** — Extract text from PDF, DOCX, and TXT files.
- 🎯 **Skill Gap Analysis** — Identify matched, missing, required, and preferred skills.
- 🤖 **AI-Powered Insights** — Integrate Google Gemini, OpenAI, and Anthropic Claude.
- ⚡ **Free Analysis Mode** — Perform deterministic analysis without external AI APIs.
- 📊 **Multi-Role Comparison** — Compare a resume against up to four job roles.
- 🔍 **Evidence-Based Matching** — Highlight matching skills directly within resume content.
- 🗺️ **Personalized Roadmap** — Generate weekly learning plans with progress tracking.
- 💬 **AI Career Assistant** — Receive context-aware career and skill-development guidance.
- 📥 **Report Export** — Download JSON reports, Markdown roadmaps, and printable results.
- 📱 **Responsive Interface** — Interactive dashboards with dark and light themes.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS, Lucide React |
| Backend | Python, FastAPI, Pydantic |
| Generative AI | Google Gemini, OpenAI, Anthropic Claude |
| Document Processing | PyPDF, python-docx |
| Data Visualization | Recharts |
| Alternative UI | Streamlit |
| Testing | Pytest, Playwright, ESLint |
| CI/CD | GitHub Actions |
| Deployment | Vercel |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[User] --> B[Next.js Frontend]
    B -->|REST API| C[FastAPI Backend]

    C --> D[Resume Parser]
    D --> E[Skill Extraction]

    C --> F[Job Description Analysis]
    E --> G[Analysis Engine]
    F --> G

    G --> H[Rule-Based Skill Matcher]
    G --> I[LLM Integration]

    I --> J[Gemini / OpenAI / Claude]

    H --> K[Structured JSON Response]
    I --> K

    K --> L[Interactive Dashboard]
    L --> M[Skill Gaps and Evidence]
    L --> N[Learning Roadmap]
    L --> O[Multi-Role Comparison]
```

---

## 🧠 How It Works

1. Upload a resume or paste resume text.
2. Enter a target job description.
3. Extract and normalize technical skills and job requirements.
4. Compare resume skills against required and preferred skills.
5. Generate structured analysis with supporting resume evidence.
6. Visualize skill coverage, missing skills, and personalized recommendations.

### Skill Coverage Formula

$$
\text{Skill Coverage} =
\frac{\text{Matched Required Skills}}
{\text{Total Unique Required Skills}}
\times 100
$$

### Example Analysis

| Metric | Result |
|---|---|
| Target Role | AI Engineer |
| Required Skills | 13 |
| Matched Skills | 12 |
| Skill Coverage | 92.3% |
| Missing Skill | CI/CD |

Based on the bundled synthetic sample resume and job description.

> Skill Coverage measures documented skill alignment, not hiring probability or ATS ranking.

---

## ⚙️ Engineering Highlights

- Deterministic skill extraction with alias normalization and boundary-aware matching.
- Modular FastAPI architecture with reusable Python analysis services.
- Structured LLM responses validated using Pydantic schemas.
- Asynchronous AI integration with graceful rule-based fallback.
- Shared analysis engine across Next.js and Streamlit interfaces.
- In-memory document processing without persistent resume storage.
- Prompt-injection safeguards, PII redaction, and explicit AI-processing consent.
- Automated backend, frontend, and end-to-end testing through GitHub Actions.

---

## 📁 Project Structure

```text
careerlens-ai/
├── frontend/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── types/
│   └── tests/
├── backend/
│   ├── app.py
│   ├── routes/
│   ├── services/
│   ├── schemas/
│   ├── prompts/
│   ├── data/
│   └── tests/
├── docs/
├── samples/
├── .github/workflows/
├── streamlit_app.py
├── LICENSE
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- Python
- Node.js and npm
- Git
- AI API key (optional)

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd careerlens-ai
```

### 2. Start the Backend

```bash
python -m venv .venv
```

Activate the virtual environment:

```bash
# Windows PowerShell
.\.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate
```

```bash
pip install -r backend/requirements.txt
cd backend
uvicorn app:app --reload --port 8000
```

### 3. Start the Frontend

Open a separate terminal from the project root:

```bash
cd frontend
npm install
npm run dev
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend | http://localhost:8000 |
| Swagger API Docs | http://localhost:8000/docs |

---

## 🔑 Environment Variables

### Backend — `backend/.env`

```env
LLM_PROVIDER=none
GEMINI_API_KEY=
GEMINI_MODEL=
OPENAI_COMPAT_BASE_URL=
OPENAI_COMPAT_API_KEY=
OPENAI_COMPAT_MODEL=
ALLOWED_ORIGINS=http://localhost:3000
```

### Frontend — `frontend/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

The default rule-based mode works without an AI API key.

---

## 🔌 REST API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Backend health check |
| GET | `/api/sample` | Sample resume and job descriptions |
| POST | `/api/extract-resume` | Extract resume text |
| POST | `/api/analyze` | Analyze resume and job description |
| POST | `/api/analyze-file` | Upload and analyze resume |
| POST | `/api/compare-roles` | Compare multiple job roles |
| POST | `/api/chat` | AI career assistant |

Full API documentation: [API Reference](docs/API.md)

---

## 🧪 Testing & Quality Assurance

- **32 backend tests** — Unit and API integration testing.
- **8 Playwright E2E tests** — Desktop and mobile workflows.
- TypeScript type checking and ESLint validation.
- Automated CI pipeline using GitHub Actions.

```bash
# Backend tests — from project root
pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -v

# Frontend quality checks
cd frontend
npx tsc --noEmit
npm run lint
npm run build

# End-to-end tests
npx playwright test
```

---

## ▲ Deployment

The application supports Vercel deployment with independently configured Next.js frontend and FastAPI backend services.

| Service | Platform |
|---|---|
| Next.js Frontend | Vercel |
| FastAPI Backend | Vercel |

See the [Deployment Guide](docs/DEPLOYMENT.md) for configuration instructions.

---

## 🔒 Privacy & Responsible AI

- Resume files are processed in memory.
- Personal information is masked before optional external AI processing.
- External AI analysis requires user consent.
- File validation, upload limits, and restricted CORS are implemented.
- Rule-based analysis is available without external AI services.

CareerLens AI is a candidate self-improvement platform, not an automated hiring or candidate-ranking system.

---

## 📚 Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Sample Analysis Output](samples/sample_output_ai_engineer.json)

---

## 👨‍💻 Author

**K.V.M. Sri Charan**

B.Tech Student | AI/ML & Full-Stack Development

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](YOUR_GITHUB_PROFILE_URL)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](YOUR_LINKEDIN_URL)

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
