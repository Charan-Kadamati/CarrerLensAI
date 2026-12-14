"""In-memory resume document parsing and validation for PDF, DOCX, and TXT files."""

from __future__ import annotations

import io
import os
import re
from dataclasses import dataclass
from typing import Final, Literal

from docx import Document
from pypdf import PdfReader
from pypdf.errors import PdfReadError

DEFAULT_MAX_FILE_SIZE_BYTES: Final[int] = 3 * 1024 * 1024  # 3 MB conservative limit
DEFAULT_MAX_TEXT_LENGTH: Final[int] = 40_000
MIN_EXTRACTABLE_CHARS: Final[int] = 30
ALLOWED_EXTENSIONS: Final[set[str]] = {".pdf", ".docx", ".txt"}


class DocumentValidationError(ValueError):
    """Raised when an uploaded document fails validation or text extraction."""

    def __init__(self, code: str, message: str, suggestion: str | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.suggestion = suggestion


@dataclass(frozen=True)
class ParsedDocument:
    """Validated in-memory parsed resume result."""

    filename: str
    file_type: Literal["pdf", "docx", "txt"]
    file_size_bytes: int
    extracted_text: str
    warnings: list[str]


def get_max_file_size_bytes() -> int:
    raw = os.getenv("MAX_FILE_SIZE_BYTES", str(DEFAULT_MAX_FILE_SIZE_BYTES)).strip()
    try:
        parsed = int(raw)
        return parsed if 1024 <= parsed <= 4_000_000 else DEFAULT_MAX_FILE_SIZE_BYTES
    except ValueError:
        return DEFAULT_MAX_FILE_SIZE_BYTES


def get_max_text_length() -> int:
    raw = os.getenv("MAX_TEXT_LENGTH", str(DEFAULT_MAX_TEXT_LENGTH)).strip()
    try:
        parsed = int(raw)
        return parsed if 1_000 <= parsed <= 100_000 else DEFAULT_MAX_TEXT_LENGTH
    except ValueError:
        return DEFAULT_MAX_TEXT_LENGTH


def clean_extracted_text(text: str, max_length: int | None = None) -> tuple[str, list[str]]:
    """Normalize whitespace and strip non-printable control characters while keeping line breaks."""
    warnings: list[str] = []
    if not text:
        return "", warnings

    # Normalize line endings and remove null bytes / control characters except \n and \t
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    normalized = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", normalized)
    # Collapse excessive spaces/tabs on each line while preserving newlines for section detection
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in normalized.split("\n")]
    # Collapse >2 consecutive blank lines
    cleaned_lines: list[str] = []
    blank_streak = 0
    for line in lines:
        if not line:
            blank_streak += 1
            if blank_streak <= 1:
                cleaned_lines.append("")
        else:
            blank_streak = 0
            cleaned_lines.append(line)

    cleaned = "\n".join(cleaned_lines).strip()
    limit = max_length or get_max_text_length()
    if len(cleaned) > limit:
        cleaned = cleaned[:limit].rstrip()
        warnings.append(
            f"Resume text exceeded {limit:,} characters and was truncated for safe processing."
        )
    return cleaned, warnings


def _detect_extension(filename: str | None) -> str:
    if not filename:
        return ""
    _, ext = os.path.splitext(filename.strip().lower())
    return ext


def _extract_pdf_bytes(data: bytes) -> str:
    if not data.lstrip().startswith(b"%PDF"):
        raise DocumentValidationError(
            code="CORRUPTED_PDF",
            message="The uploaded file does not appear to be a valid PDF document.",
            suggestion="Please export your resume as a standard PDF, DOCX, or TXT file, or paste your resume text manually.",
        )
    try:
        reader = PdfReader(io.BytesIO(data), strict=False)
    except PdfReadError as exc:
        raise DocumentValidationError(
            code="CORRUPTED_PDF",
            message="Unable to read the PDF file because it appears corrupted or malformed.",
            suggestion="Re-export the PDF or paste your resume text directly.",
        ) from exc
    except Exception as exc:
        raise DocumentValidationError(
            code="PDF_PARSE_ERROR",
            message="Failed to process the uploaded PDF file.",
            suggestion="Try uploading a DOCX/TXT file or pasting your resume text manually.",
        ) from exc

    if reader.is_encrypted:
        raise DocumentValidationError(
            code="ENCRYPTED_PDF",
            message="This PDF is password-protected or encrypted and cannot be analyzed.",
            suggestion="Remove the PDF password protection, export an unprotected copy, or paste your resume text manually.",
        )

    page_texts: list[str] = []
    for page in reader.pages:
        try:
            text = page.extract_text() or ""
            if text.strip():
                page_texts.append(text)
        except Exception:
            continue

    combined = "\n\n".join(page_texts).strip()
    if len(combined) < MIN_EXTRACTABLE_CHARS:
        raise DocumentValidationError(
            code="SCANNED_OR_EMPTY_PDF",
            message=(
                "No extractable text was found in this PDF. It may be a scanned image-only PDF "
                "or contain non-text vector graphics."
            ),
            suggestion=(
                "CareerLens AI does not run OCR on scanned images to stay lightweight and privacy-focused. "
                "Please switch to the 'Paste Resume Text' tab and paste your resume content directly."
            ),
        )
    return combined


def _extract_docx_bytes(data: bytes) -> str:
    try:
        doc = Document(io.BytesIO(data))
    except Exception as exc:
        raise DocumentValidationError(
            code="CORRUPTED_DOCX",
            message="Unable to read the DOCX file. It may be corrupted, password-protected, or not a valid Word document.",
            suggestion="Re-save the document as .docx or .txt, or paste your resume text manually.",
        ) from exc

    chunks: list[str] = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            chunks.append(text)

    # Extract text from tables as well (common in multi-column resume templates)
    for table in doc.tables:
        for row in table.rows:
            row_cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_cells:
                # Deduplicate adjacent merged-cell repeats while preserving order
                deduped: list[str] = []
                for cell_text in row_cells:
                    if not deduped or deduped[-1] != cell_text:
                        deduped.append(cell_text)
                chunks.append(" | ".join(deduped))

    combined = "\n".join(chunks).strip()
    if len(combined) < MIN_EXTRACTABLE_CHARS:
        raise DocumentValidationError(
            code="EMPTY_DOCX",
            message="The uploaded DOCX document contains little or no readable text.",
            suggestion="Ensure your resume text is not embedded solely as images, or paste the text manually.",
        )
    return combined


def _extract_txt_bytes(data: bytes) -> str:
    if b"\x00" in data[:4096]:
        raise DocumentValidationError(
            code="INVALID_TEXT_FILE",
            message="The uploaded .txt file appears to contain binary data rather than plain text.",
            suggestion="Upload a valid UTF-8 plain text resume or paste your resume text manually.",
        )

    decoded = None
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            decoded = data.decode(encoding)
            break
        except UnicodeDecodeError:
            continue

    if decoded is None:
        raise DocumentValidationError(
            code="INVALID_TEXT_ENCODING",
            message="Could not decode the text file using UTF-8 or standard Western encodings.",
            suggestion="Save the file as UTF-8 .txt or paste your resume text manually.",
        )

    if len(decoded.strip()) < MIN_EXTRACTABLE_CHARS:
        raise DocumentValidationError(
            code="EMPTY_TEXT_FILE",
            message="The uploaded text file is empty or too short to analyze.",
            suggestion="Upload a complete resume or paste at least 30 characters of resume text.",
        )
    return decoded


def extract_resume_from_bytes(
    *,
    filename: str | None,
    data: bytes,
    max_size_bytes: int | None = None,
) -> ParsedDocument:
    """Validate and extract resume text strictly in memory without disk writes."""
    safe_name = os.path.basename(filename or "resume").strip() or "resume"
    ext = _detect_extension(safe_name)
    if ext not in ALLOWED_EXTENSIONS:
        raise DocumentValidationError(
            code="UNSUPPORTED_FILE_TYPE",
            message=f"Unsupported file format '{ext or 'unknown'}'. Only PDF, DOCX, and TXT files are supported.",
            suggestion="Upload a .pdf, .docx, or .txt file, or paste your resume text manually.",
        )

    if not data or len(data) == 0:
        raise DocumentValidationError(
            code="EMPTY_FILE",
            message="The uploaded file is empty (0 bytes).",
            suggestion="Please select a non-empty resume file or paste your resume text manually.",
        )

    limit = max_size_bytes or get_max_file_size_bytes()
    if len(data) > limit:
        max_mb = round(limit / (1024 * 1024), 2)
        raise DocumentValidationError(
            code="FILE_TOO_LARGE",
            message=f"File size ({len(data):,} bytes) exceeds the {max_mb} MB maximum limit.",
            suggestion="Compress or export a smaller PDF/DOCX/TXT under 3 MB, or paste your resume text manually.",
        )

    if ext == ".pdf":
        raw_text = _extract_pdf_bytes(data)
        file_type: Literal["pdf", "docx", "txt"] = "pdf"
    elif ext == ".docx":
        raw_text = _extract_docx_bytes(data)
        file_type = "docx"
    else:
        raw_text = _extract_txt_bytes(data)
        file_type = "txt"

    cleaned_text, warnings = clean_extracted_text(raw_text)
    if len(cleaned_text) < MIN_EXTRACTABLE_CHARS:
        raise DocumentValidationError(
            code="INSUFFICIENT_TEXT",
            message="Extracted text is too short to represent a complete resume.",
            suggestion="Check your document content or paste your full resume text manually.",
        )

    return ParsedDocument(
        filename=safe_name,
        file_type=file_type,
        file_size_bytes=len(data),
        extracted_text=cleaned_text,
        warnings=warnings,
    )
