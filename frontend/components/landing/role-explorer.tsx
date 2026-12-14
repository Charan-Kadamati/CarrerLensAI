"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BrainCircuit, Code2, Database, Layers, Play, Server } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface RolePresetInfo {
  id: string;
  title: string;
  tagline: string;
  icon: typeof BrainCircuit;
  accentBg: string;
  coreSkills: string[];
  bonusSkills: string[];
  focusArea: string;
}

const ROLE_PRESETS: RolePresetInfo[] = [
  {
    id: "ai-engineer",
    title: "AI Engineer",
    tagline: "LLM workflows, RAG pipelines, FastAPI services & prompt safety",
    icon: BrainCircuit,
    accentBg: "bg-blue-600 text-white",
    coreSkills: ["Python", "SQL", "FastAPI", "Pydantic", "Large Language Models", "Prompt Engineering", "RAG", "Docker", "CI/CD", "Pytest"],
    bonusSkills: ["AWS", "Google Cloud", "Redis", "TypeScript", "Next.js", "MLOps"],
    focusArea: "Evaluates structured LLM integration, document pipelines, and production API discipline.",
  },
  {
    id: "software-developer",
    title: "Software Developer",
    tagline: "Full-stack TypeScript, React, Next.js & backend REST APIs",
    icon: Code2,
    accentBg: "bg-cyan-600 text-white",
    coreSkills: ["TypeScript", "JavaScript", "Python", "React", "Next.js", "Tailwind CSS", "Node.js", "FastAPI", "PostgreSQL", "Git"],
    bonusSkills: ["Docker", "CI/CD", "Vercel", "AWS", "Redis"],
    focusArea: "Checks full-stack delivery across UI components, typed APIs, relational data, and testing.",
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    tagline: "Analytical SQL, Pandas, Statistics, A/B Testing & BI Dashboards",
    icon: Database,
    accentBg: "bg-emerald-600 text-white",
    coreSkills: ["SQL", "PostgreSQL", "BigQuery", "Python", "Pandas", "NumPy", "Statistics", "Data Visualization", "ETL"],
    bonusSkills: ["Snowflake", "Git"],
    focusArea: "Highlights query mastery, statistical rigor, reproducible datasets, and metric communication.",
  },
  {
    id: "backend-developer",
    title: "Backend Developer",
    tagline: "Scalable Python APIs, PostgreSQL tuning, Redis & containers",
    icon: Server,
    accentBg: "bg-blue-600 text-white",
    coreSkills: ["Python", "REST API", "FastAPI", "Django", "PostgreSQL", "Redis", "Docker", "Pytest", "Git", "CI/CD"],
    bonusSkills: ["AWS", "Google Cloud", "Kubernetes", "Terraform", "gRPC"],
    focusArea: "Focuses on API architecture, relational modeling, caching, automated testing, and DevOps.",
  },
  {
    id: "ml-engineer",
    title: "Machine Learning Engineer",
    tagline: "Scikit-learn, PyTorch/TensorFlow, inference APIs & MLOps",
    icon: Layers,
    accentBg: "bg-rose-600 text-white",
    coreSkills: ["Python", "SQL", "Pandas", "NumPy", "Machine Learning", "Scikit-learn", "PyTorch", "TensorFlow", "FastAPI", "Docker", "MLOps"],
    bonusSkills: ["Natural Language Processing", "Hugging Face", "Apache Spark", "AWS", "Google Cloud"],
    focusArea: "Bridges model training & evaluation with containerized inference APIs and experiment tracking.",
  },
];

export function RoleExplorer() {
  const [activeId, setActiveId] = useState<string>("ai-engineer");
  const activeRole = ROLE_PRESETS.find((r) => r.id === activeId) ?? ROLE_PRESETS[0];
  const ActiveIcon = activeRole.icon;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-2 lg:col-span-5">
        {ROLE_PRESETS.map((role) => {
          const Icon = role.icon;
          const isSelected = role.id === activeRole.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => setActiveId(role.id)}
              className={cn(
                "w-full rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-start gap-3.5",
                isSelected
                  ? "border-blue-500/60 bg-blue-500/10 shadow-sm"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-blue-500/35"
              )}
            >
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                  isSelected
                    ? role.accentBg
                    : "surface-muted text-[var(--text-secondary)]"
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[var(--text-primary)]">{role.title}</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                  {role.tagline}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <Card className="lg:col-span-7 flex flex-col justify-between border-t-2 border-t-blue-500">
        <CardContent className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm", activeRole.accentBg)}>
                <ActiveIcon className="h-6 w-6" />
              </span>
              <div>
                <Badge variant="default" className="mb-1">
                  Built-In Role Preset
                </Badge>
                <h3 className="text-xl font-bold tracking-tight">{activeRole.title}</h3>
              </div>
            </div>
          </div>

          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {activeRole.focusArea}
          </p>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Required Skill Signals Checked
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeRole.coreSkills.map((skill) => (
                  <Badge key={skill} variant="success">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Preferred / Bonus Signals
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeRole.bonusSkills.map((skill) => (
                  <Badge key={skill} variant="violet">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border-subtle)]">
            <Link href={`/analyze?role=${activeRole.id}`}>
              <Button size="sm">
                Analyze My Resume for {activeRole.title}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href={`/analyze?sample=true&role=${activeRole.id}`}>
              <Button size="sm" variant="outline">
                <Play className="h-3.5 w-3.5 text-[var(--accent-success-text)]" />
                Run Sample for {activeRole.title}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
