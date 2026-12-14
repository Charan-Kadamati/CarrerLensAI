"""FastAPI entrypoint for CareerLens AI (Vercel and local Uvicorn compatible)."""

from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Ensure backend directory is importable regardless of current working directory
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(BACKEND_DIR / ".env")

from routes.analysis import router as analysis_router  # noqa: E402


def _parse_allowed_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000")
    origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:3000"]


app = FastAPI(
    title="CareerLens AI API",
    description=(
        "Candidate self-improvement API for analyzing resumes against job descriptions "
        "with transparent Skill Coverage, resume evidence, and learning roadmaps."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_parse_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept", "X-Api-Key", "X-Gemini-Api-Key"],
)

app.include_router(analysis_router)


@app.get("/", tags=["System"])
def root() -> dict[str, str]:
    """Basic API landing endpoint pointing to health check and interactive docs."""
    return {
        "name": "CareerLens AI API",
        "docs": "/docs",
        "health": "/health",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=True)
