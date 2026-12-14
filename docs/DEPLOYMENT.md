# CareerLens AI — Deployment Guide (Vercel)

CareerLens AI is structured as a monorepo designed for **two separate Vercel projects** connected to the same GitHub repository, with zero mandatory databases, vector stores, or Docker dependencies.

---

## 1. Architecture on Vercel

| Vercel Project | Root Directory | Framework Preset | Entrypoint / Build |
| :--- | :--- | :--- | :--- |
| **Backend API** | `backend` | **FastAPI** | `app.py` (`app` FastAPI instance), `requirements.txt`, `vercel.json` |
| **Frontend UI** | `frontend` | **Next.js** | App Router (`npm run build`), `package.json` |

Streamlit (`streamlit_app.py`) is an additional local Python interface (`requirements-streamlit.txt`) and is intentionally kept separate from `backend/requirements.txt` so the Vercel Python Function remains lightweight.

---

## 2. Step-by-Step Deployment

### Step 1: Push Repository to GitHub
Ensure `.env`, `.env.local`, `.venv`, and `node_modules` are ignored by `.gitignore`, then push your repository to GitHub.

### Step 2: Deploy the Backend Project (`backend/`)
1. Open the Vercel Dashboard → **Add New... → Project** and import your GitHub repository.
2. Set **Root Directory** to `backend`.
3. Confirm **Framework Preset** is **FastAPI** (Vercel automatically detects `app.py` exporting `app` and `requirements.txt` on Python Fluid Compute).
4. Add Environment Variables:
   ```env
   LLM_PROVIDER=none
   GEMINI_API_KEY=
   GEMINI_MODEL=
   ALLOWED_ORIGINS=http://localhost:3000
   ```
   *(Optional: If enabling Gemini AI mode, set `LLM_PROVIDER=gemini`, your `GEMINI_API_KEY`, and a supported `GEMINI_MODEL` such as `gemini-2.5-flash`.)*
5. Click **Deploy**.
6. Copy the assigned production URL (for example, `https://careerlens-api.vercel.app`) and verify `/health` and `/docs`.

### Step 3: Deploy the Frontend Project (`frontend/`)
1. In Vercel Dashboard → **Add New... → Project**, import the **same** GitHub repository again.
2. Set **Root Directory** to `frontend`.
3. Confirm **Framework Preset** is **Next.js**.
4. Add Environment Variable:
   ```env
   NEXT_PUBLIC_API_URL=https://careerlens-api.vercel.app
   ```
   *(Replace with your actual Backend Vercel URL from Step 2, with no trailing slash.)*
5. Click **Deploy** and copy the assigned Frontend URL (for example, `https://careerlens-ai.vercel.app`).

### Step 4: Lock Down Backend CORS Origins
1. Return to the **Backend** Vercel Project → **Settings → Environment Variables**.
2. Update `ALLOWED_ORIGINS` to include your deployed Frontend URL (comma-separated if needed, no trailing slashes):
   ```env
   ALLOWED_ORIGINS=https://careerlens-ai.vercel.app
   ```
3. Redeploy the Backend project so the updated CORS origin takes effect.

---

## 3. Vercel Runtime Limits & Safeguards

- **Request Payload Limit**: Vercel Functions enforce a 4.5 MB request/response body limit. CareerLens AI sets a conservative **3 MB** maximum file upload limit (`MAX_FILE_SIZE_BYTES=3145728`) so multipart uploads stay safely below platform limits.
- **Stateless Memory Processing**: Uploaded resumes are parsed strictly in memory via `io.BytesIO` and never written to local disk.
- **Bundle Exclusion**: `backend/vercel.json` excludes `tests/**` and `__pycache__/**` from the deployed function bundle.
