"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "skill-coverage-vs-ats",
    question: "Why is Skill Coverage different from an ATS score?",
    answer:
      "Real Applicant Tracking Systems vary by employer and do not publish proprietary ranking formulas. CareerLens AI calculates Skill Coverage strictly as (Matched Required Skills / Total Unique Required Skills) × 100 after alias normalization, so every percentage point is transparent and backed by resume evidence rather than predicting hiring probability.",
  },
  {
    id: "scanned-pdf-ocr",
    question: "Why aren't scanned image-only PDFs OCR'd?",
    answer:
      "Bundling heavyweight OCR engines would bloat serverless deployments and increase cold-start latency. Instead, CareerLens AI detects image-only or encrypted PDFs cleanly and prompts you to paste your resume text manually for instant, accurate analysis.",
  },
  {
    id: "pii-redaction",
    question: "What personal data gets redacted before optional Gemini AI calls?",
    answer:
      "Before sending any text to an external AI provider (only when AI mode is configured and you explicitly check the consent box), CareerLens AI automatically masks email addresses, phone numbers, and LinkedIn/GitHub/social profile URLs while keeping technical skills, projects, and experience intact.",
  },
  {
    id: "rule-based-demo",
    question: "How does Rule-Based Demo Mode work without an API key?",
    answer:
      "Rule-Based Demo Mode runs 100% deterministically in Python using a curated technical skill taxonomy, boundary-safe regex matching, alias normalization (such as JS → JavaScript and Postgres → PostgreSQL), section-aware job requirement parsing, and template-based weekly learning roadmaps.",
  },
  {
    id: "in-memory-privacy",
    question: "Are uploaded resumes stored on the server?",
    answer:
      "No. Uploaded PDF, DOCX, and TXT files (capped at 3 MB) are streamed into memory via io.BytesIO, parsed, analyzed, and discarded immediately once the HTTP response finishes. There is no database, vector store, or local disk upload folder.",
  },
  {
    id: "boundary-matching",
    question: "Why won't Java match JavaScript or PostgreSQL match SQL?",
    answer:
      "CareerLens AI compiles custom token-boundary patterns rather than naive substring checks. That prevents Java from matching JavaScript, prevents C from matching CSS or C++, and ensures PostgreSQL does not falsely trigger standalone SQL unless SQL appears independently.",
  },
];

export function FaqAccordion() {
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);

  return (
    <div className="space-y-3">
      {FAQ_ITEMS.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div
            key={item.id}
            className="surface-card overflow-hidden rounded-2xl transition-colors"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`faq-panel-${item.id}`}
              onClick={() => setOpenId(isOpen ? "" : item.id)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-medium text-sm text-[var(--text-primary)] hover:bg-indigo-500/5 cursor-pointer"
            >
              <span>{item.question}</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200",
                  isOpen ? "rotate-180 text-indigo-400" : ""
                )}
              />
            </button>
            {isOpen && (
              <div
                id={`faq-panel-${item.id}`}
                className="border-t border-[var(--border-subtle)] px-5 py-4 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed"
              >
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
