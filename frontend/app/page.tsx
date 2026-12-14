import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Lock,
  MessageCircle,
  Play,
  ShieldCheck,
} from "lucide-react";
import { FaqAccordion } from "@/components/landing/faq-accordion";
import { RoleExplorer } from "@/components/landing/role-explorer";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    step: "01",
    color: "text-blue-400 light:text-blue-600",
    title: "Upload Resume & Job Description",
    description:
      "Drop a PDF, DOCX, or TXT resume (up to 3 MB) or paste text, then add any job description or pick a role preset.",
  },
  {
    step: "02",
    color: "text-emerald-400 light:text-emerald-600",
    title: "Verify Evidence & Skill Coverage",
    description:
      "Inspect exact required-skill coverage math, normalized skill matches with resume evidence quotes, and missing gaps.",
  },
  {
    step: "03",
    color: "text-amber-400 light:text-amber-600",
    title: "Build Your Plan & Ask AI",
    description:
      "Follow a weekly learning checklist, export JSON or roadmap.md, or chat inside the AI Assistant bubble with Gemini, Claude, or OpenAI.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative overflow-hidden">
      {/* Ambient Light Orbs for Glassmorphism Refraction */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto max-w-6xl h-[560px]"
      >
        <div className="absolute -left-24 top-8 h-80 w-80 rounded-full bg-blue-600/25 light:bg-blue-400/20 blur-[100px]" />
        <div className="absolute right-12 top-16 h-96 w-96 rounded-full bg-emerald-500/20 light:bg-emerald-400/20 blur-[110px]" />
        <div className="absolute left-1/2 top-44 -translate-x-1/2 h-72 w-72 rounded-full bg-cyan-500/15 light:bg-cyan-400/15 blur-[100px]" />
      </div>

      {/* Glassmorphic Split Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="glass-chip inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)]">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>CareerLens AI &bull; Transparent Resume Intelligence</span>
            </div>

            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-[1.07]">
              Understand Your Resume.{" "}
              <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-400 light:from-blue-600 light:via-cyan-600 light:to-emerald-600 bg-clip-text text-transparent">
                Bridge Your Skill Gaps.
              </span>
            </h1>

            <p className="max-w-xl text-base text-[var(--text-secondary)] sm:text-lg leading-relaxed">
              Match your resume against any target role with transparent Skill Coverage,
              resume-grounded evidence, multi-role comparison, and an interactive AI Career Assistant—all processed strictly in memory.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Link href="/analyze">
                <Button size="lg" className="w-full sm:w-auto shadow-lg shadow-blue-600/25">
                  Analyze My Resume
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/analyze?sample=true">
                <Button
                  size="lg"
                  variant="outline"
                  className="glass-chip w-full sm:w-auto hover:bg-white/10"
                >
                  <Play className="h-4 w-4 text-[var(--accent-success-text)]" />
                  Try Sample Analysis
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <FileSearch className="h-3.5 w-3.5 text-blue-400" />
                PDF, DOCX &amp; TXT
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                In-Memory Only
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="h-3.5 w-3.5 text-cyan-400" />
                Gemini &bull; Claude &bull; ChatGPT BYOK
              </span>
            </div>
          </div>

          {/* Layered Glassmorphic Interactive Preview */}
          <div className="relative lg:col-span-5">
            <Link
              href="/analyze?sample=true"
              className="glass-panel block rounded-3xl p-6 space-y-5 transition-all hover:-translate-y-0.5 hover:border-blue-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {/* Top Window Strip */}
              <div className="flex items-center justify-between border-b border-white/10 light:border-slate-900/10 pb-3.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <span className="text-[11px] font-medium text-[var(--accent-info-text)] inline-flex items-center gap-1">
                  Sample Workspace Preview &bull; Run Live <ArrowRight className="h-3 w-3" />
                </span>
              </div>

              {/* Coverage Ring Glass Sub-card */}
              <div className="glass-chip rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    Transparent Skill Coverage
                  </p>
                  <p className="text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                    92.3%
                  </p>
                  <p className="font-mono text-[11px] text-[var(--accent-success-text)]">
                    (12 / 13) × 100
                  </p>
                </div>
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-[6px] border-emerald-400/90 border-t-white/15 light:border-t-slate-200">
                  <span className="text-xs font-semibold text-[var(--accent-success-text)]">
                    12 / 13
                  </span>
                </div>
              </div>

              {/* Evidence & Gap Pills */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Verified Resume Evidence
                  </span>
                  <span className="text-[11px] text-[var(--accent-success-text)]">
                    Grounded Quotes
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="glass-chip inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-[var(--accent-success-text)]">
                    <CheckCircle2 className="h-3 w-3" /> Python
                  </span>
                  <span className="glass-chip inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-[var(--accent-success-text)]">
                    <CheckCircle2 className="h-3 w-3" /> FastAPI
                  </span>
                  <span className="glass-chip inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-[var(--accent-success-text)]">
                    <CheckCircle2 className="h-3 w-3" /> RAG
                  </span>
                  <span className="glass-chip inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-rose-300 light:text-rose-700 border-rose-400/30">
                    Gap: CI/CD
                  </span>
                </div>
              </div>

              {/* Nested Glass AI Coach Bubble Snippet */}
              <div className="glass-chip rounded-2xl p-3.5 space-y-1.5 border-blue-400/25">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--accent-info-text)]">
                    AI Career Assistant
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    Auto-detects API Key
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  &ldquo;Add a GitHub Actions workflow running pytest and linting to close your CI/CD gap in Week 1.&rdquo;
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Glassmorphic 3-Step Workflow */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {STEPS.map((item) => (
            <div key={item.step} className="glass-panel rounded-2xl p-6 space-y-2.5">
              <span className={`font-mono text-xs font-bold ${item.color}`}>
                STEP {item.step}
              </span>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {item.title}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Role Explorer */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Explore Target Roles</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Preview required and preferred technical signals across five engineering roles.
            </p>
          </div>
          <Link
            href="/analyze"
            className="text-sm font-medium text-blue-400 light:text-blue-600 hover:underline inline-flex items-center gap-1"
          >
            Open full workspace <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <RoleExplorer />
      </section>

      {/* FAQ & Privacy */}
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-10">
        <div>
          <h2 className="mb-6 text-center text-2xl font-bold tracking-tight">
            Frequently Asked Questions
          </h2>
          <FaqAccordion />
        </div>

        <div className="glass-panel rounded-2xl p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-emerald-500/25">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-400 light:text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Privacy-First &amp; Zero Storage
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Uploaded files are parsed in memory and discarded immediately. Session API keys stay in browser memory and personal identifiers are masked before any optional AI call.
              </p>
            </div>
          </div>
          <Link href="/analyze" className="shrink-0">
            <Button size="sm">Get Started</Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
