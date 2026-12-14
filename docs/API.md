# CareerLens AI — API Reference

Base URL (local development): `http://localhost:8000`
Interactive OpenAPI / Swagger UI: `/docs`
ReDoc: `/redoc`

---

## 1. `GET /health`

Returns service health, active analysis modes, and provider configuration status without exposing any secret keys.

**Response `200 OK`**:
```json
{
  "status": "ok",
  "app_name": "CareerLens AI",
  "version": "1.0.0",
  "available_modes": ["rule_based"],
  "capabilities": {
    "rule_based_available": true,
    "ai_available": false,
    "configured_provider": "none",
    "configured_model": null,
    "ai_disabled_reason": "AI mode is disabled (LLM_PROVIDER=none). Running in deterministic rule-based demo mode."
  },
  "max_file_size_bytes": 3145728
}
```

---

## 2. `GET /api/sample`

Returns a synthetic sample resume and 5 preset job descriptions (`AI Engineer`, `Software Developer`, `Data Analyst`, `Backend Developer`, `Machine Learning Engineer`).

---

## 3. `POST /api/extract-resume`

Extracts and cleans text in memory from an uploaded `.pdf`, `.docx`, or `.txt` file (maximum 3 MB).

- **Content-Type**: `multipart/form-data`
- **Form Field**: `file` (required)

**Error Codes**:
- `400 UNSUPPORTED_FILE_TYPE`: Only `.pdf`, `.docx`, and `.txt` are accepted.
- `400 EMPTY_FILE`: 0-byte upload.
- `400 ENCRYPTED_PDF`: Password-protected PDF.
- `400 SCANNED_OR_EMPTY_PDF`: Image-only PDF without extractable text (suggests manual paste).
- `400 CORRUPTED_PDF` / `CORRUPTED_DOCX`: Malformed file structure.
- `413 FILE_TOO_LARGE`: Exceeds 3 MB limit.

---

## 4. `POST /api/analyze`

Analyzes pasted or previously extracted resume text against a job description.

- **Content-Type**: `application/json`
- **Request Body**:
```json
{
  "resume_text": "B.Tech CS. Skills: Python, SQL, FastAPI...",
  "job_description": "Required Skills: Python, SQL, FastAPI, Docker...",
  "job_title": "AI Engineer",
  "company_name": "NovaMind AI",
  "mode": "rule_based",
  "ai_consent": false
}
```

---

## 5. `POST /api/analyze-file`

Combines file extraction and resume-vs-job analysis in a single multipart request.

- **Content-Type**: `multipart/form-data`
- **Form Fields**:
  - `file` (UploadFile, required)
  - `job_description` (string, min 30 chars, required)
  - `job_title` (string, optional, default `"Target Role"`)
  - `company_name` (string, optional)
  - `mode` (`"rule_based"` or `"ai"`, default `"rule_based"`)
  - `ai_consent` (boolean, required `true` when `mode=ai`)

---

## 6. Structured Error Format

Errors return a consistent `detail` object:
```json
{
  "detail": {
    "code": "LLM_TIMEOUT",
    "message": "Gemini request timed out after 30 seconds.",
    "fallback_available": true,
    "suggestion": "Switch to Rule-Based Demo Mode for instant deterministic analysis."
  }
}
```
