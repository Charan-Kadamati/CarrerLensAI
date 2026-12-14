"""Automated tests for in-memory PDF, DOCX, and TXT document parsing and validation."""

from __future__ import annotations

import pytest

from services.document_parser import DocumentValidationError, extract_resume_from_bytes
from tests.conftest import build_blank_pdf_bytes, build_docx_bytes, build_minimal_pdf_bytes


def test_pdf_text_extraction_success() -> None:
    pdf_bytes = build_minimal_pdf_bytes(
        "Aarav Mehta Python FastAPI PostgreSQL AI Engineering Intern B.Tech Computer Science"
    )
    parsed = extract_resume_from_bytes(filename="resume.pdf", data=pdf_bytes)
    assert parsed.file_type == "pdf"
    assert "Python" in parsed.extracted_text
    assert "FastAPI" in parsed.extracted_text


def test_docx_text_extraction_paragraphs_and_tables() -> None:
    docx_bytes = build_docx_bytes(
        paragraphs=[
            "Candidate Profile: Priya Sharma",
            "Education: B.Tech in Information Technology",
        ],
        table_rows=[
            ["Skills", "Python, PostgreSQL, Docker"],
            ["Projects", "Document Analyzer with FastAPI and Pytest"],
        ],
    )
    parsed = extract_resume_from_bytes(filename="resume.docx", data=docx_bytes)
    assert parsed.file_type == "docx"
    assert "Priya Sharma" in parsed.extracted_text
    assert "PostgreSQL" in parsed.extracted_text
    assert "Docker" in parsed.extracted_text


def test_txt_extraction_success() -> None:
    content = b"Jane Doe\nSkills: Python, SQL, FastAPI, Docker, Git\nExperience: Backend Intern\n"
    parsed = extract_resume_from_bytes(filename="resume.txt", data=content)
    assert parsed.file_type == "txt"
    assert "FastAPI" in parsed.extracted_text


def test_empty_file_rejected() -> None:
    with pytest.raises(DocumentValidationError) as exc:
        extract_resume_from_bytes(filename="empty.pdf", data=b"")
    assert exc.value.code == "EMPTY_FILE"


def test_scanned_blank_pdf_rejected_with_manual_guidance() -> None:
    blank_pdf = build_blank_pdf_bytes()
    with pytest.raises(DocumentValidationError) as exc:
        extract_resume_from_bytes(filename="scanned.pdf", data=blank_pdf)
    assert exc.value.code == "SCANNED_OR_EMPTY_PDF"
    assert "OCR" in (exc.value.suggestion or "")


def test_encrypted_pdf_rejected() -> None:
    encrypted_pdf = build_blank_pdf_bytes(password="topsecret")
    with pytest.raises(DocumentValidationError) as exc:
        extract_resume_from_bytes(filename="locked.pdf", data=encrypted_pdf)
    assert exc.value.code == "ENCRYPTED_PDF"


def test_corrupted_pdf_and_docx_rejected() -> None:
    with pytest.raises(DocumentValidationError) as pdf_exc:
        extract_resume_from_bytes(filename="broken.pdf", data=b"not a real pdf payload")
    assert pdf_exc.value.code == "CORRUPTED_PDF"

    with pytest.raises(DocumentValidationError) as docx_exc:
        extract_resume_from_bytes(filename="broken.docx", data=b"PK\x03\x04corrupted")
    assert docx_exc.value.code == "CORRUPTED_DOCX"


def test_invalid_file_type_rejected() -> None:
    with pytest.raises(DocumentValidationError) as exc:
        extract_resume_from_bytes(filename="resume.exe", data=b"MZ" + b"0" * 64)
    assert exc.value.code == "UNSUPPORTED_FILE_TYPE"


def test_oversized_file_rejected() -> None:
    oversized = b"A" * (3 * 1024 * 1024 + 10)
    with pytest.raises(DocumentValidationError) as exc:
        extract_resume_from_bytes(filename="big.txt", data=oversized)
    assert exc.value.code == "FILE_TOO_LARGE"
