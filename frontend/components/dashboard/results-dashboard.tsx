"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  FileCheck2,
  FileDown,
  Filter,
  FolderGit2,
  GraduationCap,
  Highlighter,
  Lightbulb,
  MessageCircle,
  Printer,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ResumeEvidenceHighlighter } from "@/components/dashboard/resume-evidence-highlighter";
import { SkillCategoryRadar, shortCategoryLabel } from "@/components/dashboard/skill-category-radar";
import { SkillCoverageChart } from "@/components/dashboard/skill-coverage-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalysisResponse, ComparisonStatus, PriorityLevel } from "@/types/analysis";

type ResultTab = "skills" | "background" | "roadmap" | "highlighter";

interface ResultsDashboardProps {
  result: AnalysisResponse;
  resumeText?: string;
  onOpenAiBubble?: () => void;
  onReset: () => void;
}

const ROADMAP_EVENT = "careerlens-roadmap-change";
const EMPTY_ROADMAP_JSON = "{}";
const INITIAL_EVIDENCE_LIMIT = 6;

function subscribeRoadmap(callback: () => void): () => void {
  const onChange = () => callback();
  window.addEventListener("storage", onChange);
  window.addEventListener(ROADMAP_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(ROADMAP_EVENT, onChange);
  };
}

function statusBadge(status: ComparisonStatus) {
  if (status === "matched") return <Badge variant="success">Matched</Badge>;
  if (status === "partial") return <Badge variant="warning">Partial</Badge>;
  return <Badge variant="danger">Missing</Badge>;
}

function priorityBadge(priority: PriorityLevel) {
  if (priority === "High") return <Badge variant="danger">High</Badge>;
  if (priority === "Medium") return <Badge variant="warning">Medium</Badge>;
  return <Badge variant="secondary">Low</Badge>;
}

export function ResultsDashboard({
  result,
  resumeText = "",
  onOpenAiBubble,
  onReset,
}: ResultsDashboardProps) {
  const [copied, setCopied] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [activeTab, setActiveTab] = useState<ResultTab>("skills");
  const [chartType, setChartType] = useState<"radar" | "bar">("radar");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  useEffect(() => {
    if (!exportOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [exportOpen]);

  const roadmapStorageKey = useMemo(() => {
    const slug = result.job_title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    return `careerlens-roadmap-v1:${slug || "target-role"}`;
  }, [result.job_title]);

  const roadmapRaw = useSyncExternalStore(
    subscribeRoadmap,
    () => {
      try {
        return window.localStorage.getItem(roadmapStorageKey) || EMPTY_ROADMAP_JSON;
      } catch {
        return EMPTY_ROADMAP_JSON;
      }
    },
    () => EMPTY_ROADMAP_JSON
  );

  const completedWeeks = useMemo<Record<string, boolean>>(() => {
    try {
      const parsed = JSON.parse(roadmapRaw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }, [roadmapRaw]);

  const toggleWeekCompleted = (weekKey: string) => {
    const next = { ...completedWeeks, [weekKey]: !completedWeeks[weekKey] };
    try {
      window.localStorage.setItem(roadmapStorageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(ROADMAP_EVENT));
    } catch {
      // Ignore storage quota issues
    }
  };

  const categoryForSkill = (skill: string): string => {
    return shortCategoryLabel(result.skill_categories?.[skill] ?? "Other Technical");
  };

  const availableCategories = useMemo(() => {
    const domains = new Set<string>();
    const allSkills = [
      ...result.job_requirements.required_skills,
      ...result.job_requirements.preferred_skills,
      ...result.matching_skills.map((m) => m.skill),
      ...result.missing_skills,
    ];
    for (const skill of allSkills) {
      domains.add(shortCategoryLabel(result.skill_categories?.[skill] ?? "Other Technical"));
    }
    return ["All", ...Array.from(domains)];
  }, [result]);

  const matchesCategory = (skill: string): boolean => {
    if (selectedCategory === "All") return true;
    return categoryForSkill(skill) === selectedCategory;
  };

  const filteredRequiredSkills = result.job_requirements.required_skills.filter(matchesCategory);
  const filteredPreferredSkills = result.job_requirements.preferred_skills.filter(matchesCategory);
  const filteredMatchingSkills = result.matching_skills.filter((m) => matchesCategory(m.skill));
  const filteredPreferredMatches = result.preferred_skill_matches.filter((p) =>
    matchesCategory(p.skill)
  );
  const filteredMissingRequired = result.missing_skills.filter(matchesCategory);
  const filteredMissingPreferred = result.missing_preferred_skills.filter(matchesCategory);

  const visibleMatchingSkills = showAllMatches
    ? filteredMatchingSkills
    : filteredMatchingSkills.slice(0, INITIAL_EVIDENCE_LIMIT);

  const completedCount = result.learning_roadmap.filter(
    (step) => Boolean(completedWeeks[`week-${step.week}-${step.topic}`])
  ).length;

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = result.job_title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    link.href = url;
    link.download = `careerlens-${slug || "analysis"}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  };

  const handleExportRoadmapMd = () => {
    const lines: string[] = [
      `# CareerLens AI Learning Roadmap — ${result.job_title}`,
      "",
      `- **Analysis Mode:** ${result.analysis_mode === "ai" ? `AI (${result.provider})` : "Rule-Based Demo Mode"}`,
      `- **Current Skill Coverage:** ${
        result.skill_coverage.available && result.skill_coverage.percentage !== null
          ? `${result.skill_coverage.percentage}% (${result.skill_coverage.formula})`
          : "Unavailable"
      }`,
      `- **Progress:** ${completedCount} / ${result.learning_roadmap.length} weeks completed`,
      "",
      "## Weekly Action Checklist",
      "",
    ];

    for (const step of result.learning_roadmap) {
      const checked = completedWeeks[`week-${step.week}-${step.topic}`] ? "x" : " ";
      const target = step.target_skill ? ` (${step.target_skill})` : "";
      lines.push(`- [${checked}] **Week ${step.week}: ${step.topic}**${target} — ${step.task}`);
    }

    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = result.job_title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    link.href = url;
    link.download = `roadmap-${slug || "careerlens"}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore if clipboard permission is unavailable
    }
    setExportOpen(false);
  };

  const isAi = result.analysis_mode === "ai";

  const breakdownChartData = [
    {
      category: "Required",
      Matched: result.skill_coverage.matched_count,
      Missing: result.missing_skills.length,
    },
    {
      category: "Preferred",
      Matched: result.preferred_skill_matches.length,
      Missing: result.missing_preferred_skills.length,
    },
  ];

  return (
    <section aria-label="Analysis Results Dashboard" className="min-w-0 max-w-full space-y-6">
      {/* Clean Top Summary Header */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)]/75 px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isAi ? "bg-emerald-400" : "bg-blue-400"
                  }`}
                />
                {isAi ? (
                  <>
                    <span>AI Analysis</span>
                    <span className="font-normal text-[var(--text-secondary)]">
                      &middot;{" "}
                      {result.provider === "gemini"
                        ? "Gemini"
                        : result.provider === "anthropic"
                          ? "Claude"
                          : result.provider === "openai"
                            ? "OpenAI"
                            : result.provider}
                      {result.model ? ` / ${result.model}` : ""}
                    </span>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <Cpu className="h-3 w-3 text-[var(--accent-info-text)]" />
                    Rule-Based Demo Mode
                  </span>
                )}
              </span>
              {result.company_name && (
                <Badge variant="secondary">{result.company_name}</Badge>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Gap Analysis: {result.job_title}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {result.privacy_notice}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {onOpenAiBubble && (
              <Button type="button" variant="outline" size="sm" onClick={onOpenAiBubble}>
                <MessageCircle className="h-4 w-4 text-blue-400" />
                Ask AI
              </Button>
            )}

            <div className="relative" ref={exportRef}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setExportOpen((prev) => !prev)}
                aria-expanded={exportOpen}
              >
                <Download className="h-4 w-4" />
                {copied ? "Copied!" : "Export"}
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              </Button>

              {exportOpen && (
                <div className="surface-card absolute right-0 z-30 mt-2 w-44 rounded-xl p-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-blue-500/10 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy JSON
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-blue-500/10 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-blue-500/10 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Report
                  </button>
                </div>
              )}
            </div>

            <Button type="button" size="sm" onClick={onReset}>
              <RotateCcw className="h-4 w-4" />
              Analyze Another
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Balanced 2-Card Executive Summary Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="pb-2">
            <CardTitle>Transparent Skill Coverage</CardTitle>
            <CardDescription>
              Deterministic required-skill ratio and snapshot counts
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <SkillCoverageChart coverage={result.skill_coverage} />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:col-span-5">
              <div className="rounded-xl bg-[var(--bg-muted)]/60 p-3">
                <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Matched
                </span>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {result.skill_coverage.matched_count}
                  <span className="text-xs font-normal text-[var(--text-secondary)]">
                    /{result.skill_coverage.required_count}
                  </span>
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-muted)]/60 p-3">
                <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                  Missing
                </span>
                <p className="mt-1 text-xl font-bold tabular-nums">{result.missing_skills.length}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-muted)]/60 p-3">
                <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  Preferred
                </span>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {result.preferred_skill_matches.length}
                  <span className="text-xs font-normal text-[var(--text-secondary)]">
                    /{result.job_requirements.preferred_skills.length}
                  </span>
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-muted)]/60 p-3">
                <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Extracted
                </span>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {result.resume_summary.technical_skills.length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Skill Distribution</CardTitle>
                <CardDescription>
                  Switch between domain radar and requirement tier chart
                </CardDescription>
              </div>
              <div className="no-print surface-muted inline-flex rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setChartType("radar")}
                  className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    chartType === "radar"
                      ? "bg-blue-600 text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Domain Radar
                </button>
                <button
                  type="button"
                  onClick={() => setChartType("bar")}
                  className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    chartType === "bar"
                      ? "bg-blue-600 text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Required vs. Preferred
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {chartType === "radar" ? (
              <SkillCategoryRadar result={result} />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={breakdownChartData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="category" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "rgba(148,163,184,0.25)",
                        borderRadius: "0.75rem",
                        color: "#f1f5f9",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="Matched" fill="#10b981" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Missing" fill="#f43f5e" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Clean Tab Bar (single horizontal scroll row on mobile, wrapping on larger screens) */}
      <div
        role="tablist"
        aria-label="Detailed Analysis Sections"
        className="no-print surface-card flex w-full max-w-full min-w-0 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 rounded-2xl p-1.5"
      >
        {[
          { id: "skills", label: "Skills & Evidence", icon: CheckCircle2 },
          { id: "background", label: "Qualifications & Experience", icon: Award },
          { id: "roadmap", label: "Action Plan & Roadmap", icon: BookOpen },
          ...(resumeText
            ? [{ id: "highlighter", label: "Resume Highlighter", icon: Highlighter }]
            : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as ResultTab)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-blue-600 text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Skills & Evidence */}
      {activeTab === "skills" && (
        <div className="space-y-6">
          {availableCategories.length > 1 && (
            <div className="no-print flex w-full max-w-full min-w-0 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-2 pb-1">
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] mr-1 whitespace-nowrap">
                <Filter className="h-3.5 w-3.5 text-[var(--accent-info-text)]" />
                Filter by Domain:
              </span>
              {availableCategories.map((cat) => (
                <Button
                  key={cat}
                  type="button"
                  size="sm"
                  className="shrink-0 whitespace-nowrap"
                  variant={selectedCategory === cat ? "default" : "outline"}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </Button>
              ))}
            </div>
          )}

          {/* Compact Matching Skills Evidence vs Missing Skills Table (Balanced Height) */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Matching Skills &amp; Evidence ({filteredMatchingSkills.length})
                  </CardTitle>
                  {filteredMatchingSkills.length > INITIAL_EVIDENCE_LIMIT && (
                    <button
                      type="button"
                      onClick={() => setShowAllMatches((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 light:text-blue-600 hover:underline cursor-pointer"
                    >
                      {showAllMatches ? (
                        <>
                          Show compact <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Show all {filteredMatchingSkills.length} <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {visibleMatchingSkills.length > 0 ? (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {visibleMatchingSkills.map((item) => (
                      <div key={item.skill} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-[var(--text-primary)]">
                              {item.skill}
                            </span>
                            {item.matched_via && (
                              <span className="text-[11px] text-blue-400 light:text-blue-600">
                                via {item.matched_via}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            {categoryForSkill(item.skill)}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                          &ldquo;{item.evidence}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--text-secondary)] py-2">
                    No matching required skills in this view.
                  </p>
                )}

                {filteredPreferredMatches.length > 0 && (
                  <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400 light:text-cyan-700">
                      Preferred Skills Matched ({filteredPreferredMatches.length})
                    </p>
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {filteredPreferredMatches.map((pref) => (
                        <div key={pref.skill} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-cyan-300 light:text-cyan-700">
                              {pref.skill}
                            </span>
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              {categoryForSkill(pref.skill)}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                            &ldquo;{pref.evidence}&rdquo;
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <XCircle className="h-4 w-4 text-rose-400" />
                  Missing Skills ({filteredMissingRequired.length + filteredMissingPreferred.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {filteredMissingRequired.length === 0 &&
                filteredMissingPreferred.length === 0 ? (
                  <div className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-300 light:text-emerald-800">
                    No missing skills in this view!
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-secondary)]">
                          <th className="py-2 pr-4 font-medium">Skill</th>
                          <th className="py-2 pr-4 font-medium">Domain</th>
                          <th className="py-2 pr-4 font-medium">Tier</th>
                          <th className="py-2 font-medium">Priority</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {filteredMissingRequired.map((skill) => (
                          <tr key={`req-${skill}`}>
                            <td className="py-2.5 pr-4 font-medium text-sm">{skill}</td>
                            <td className="py-2.5 pr-4 text-xs text-[var(--text-secondary)]">
                              {categoryForSkill(skill)}
                            </td>
                            <td className="py-2.5 pr-4">
                              <Badge variant="danger">Required</Badge>
                            </td>
                            <td className="py-2.5 text-xs text-[var(--text-secondary)]">
                              Core Gap
                            </td>
                          </tr>
                        ))}
                        {filteredMissingPreferred.map((skill) => (
                          <tr key={`pref-${skill}`}>
                            <td className="py-2.5 pr-4 font-medium text-sm">{skill}</td>
                            <td className="py-2.5 pr-4 text-xs text-[var(--text-secondary)]">
                              {categoryForSkill(skill)}
                            </td>
                            <td className="py-2.5 pr-4">
                              <Badge variant="secondary">Preferred</Badge>
                            </td>
                            <td className="py-2.5 text-xs text-[var(--text-secondary)]">
                              Bonus Gap
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Required vs. Preferred Overview</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Required Skills ({filteredRequiredSkills.length})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {filteredRequiredSkills.length > 0 ? (
                    filteredRequiredSkills.map((skill) => {
                      const isMissing = result.missing_skills.includes(skill);
                      return (
                        <Badge key={skill} variant={isMissing ? "danger" : "success"}>
                          {skill}
                        </Badge>
                      );
                    })
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No required skills in this domain filter.
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Preferred Skills ({filteredPreferredSkills.length})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {filteredPreferredSkills.length > 0 ? (
                    filteredPreferredSkills.map((skill) => {
                      const isMissing = result.missing_preferred_skills.includes(skill);
                      return (
                        <Badge key={skill} variant={isMissing ? "secondary" : "violet"}>
                          {skill}
                        </Badge>
                      );
                    })
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No preferred skills in this domain filter.
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Qualifications & Experience */}
      {activeTab === "background" && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Extracted Resume Snapshot</CardTitle>
              <CardDescription>
                Structured facts parsed from your supplied resume
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-400 light:text-blue-700">
                  <GraduationCap className="h-4 w-4" />
                  Qualifications ({result.resume_summary.qualifications.length})
                </h4>
                {result.resume_summary.qualifications.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                    {result.resume_summary.qualifications.map((q, idx) => (
                      <li key={idx}>&bull; {q}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">None detected.</p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-400 light:text-cyan-700">
                  <Briefcase className="h-4 w-4" />
                  Experience ({result.resume_summary.experience.length})
                </h4>
                {result.resume_summary.experience.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                    {result.resume_summary.experience.map((exp, idx) => (
                      <li key={idx}>&bull; {exp}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">None detected.</p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400 light:text-emerald-700">
                  <FolderGit2 className="h-4 w-4" />
                  Projects ({result.resume_summary.projects.length})
                </h4>
                {result.resume_summary.projects.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                    {result.resume_summary.projects.map((proj, idx) => (
                      <li key={idx}>&bull; {proj}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">None detected.</p>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Award className="h-4 w-4 text-blue-400" />
                  Qualification Comparison
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {result.qualification_analysis.length > 0 ? (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {result.qualification_analysis.map((item, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium">{item.requirement}</p>
                          {statusBadge(item.status)}
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">{item.evidence}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--text-secondary)]">
                    No formal degree or certification requirements extracted.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Briefcase className="h-4 w-4 text-cyan-400" />
                  Experience Comparison
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {result.experience_analysis.length > 0 ? (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {result.experience_analysis.map((item, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium">{item.requirement}</p>
                          {statusBadge(item.status)}
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">{item.evidence}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--text-secondary)]">
                    No explicit experience duration requirements extracted.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 3: Action Plan, Roadmap & Resume Improvements */}
      {activeTab === "roadmap" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Lightbulb className="h-4 w-4 text-amber-400" />
                  {isAi ? "AI-Generated Recommendations" : "Personalized Recommendations"}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {result.recommendations.length > 0 ? (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {result.recommendations.map((rec, idx) => (
                      <div key={`${rec.skill}-${idx}`} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-sm">{rec.skill}</span>
                          {priorityBadge(rec.priority)}
                        </div>
                        <p className="text-xs sm:text-sm text-[var(--text-primary)]">{rec.action}</p>
                        {rec.reason && (
                          <p className="text-xs text-[var(--text-secondary)]">{rec.reason}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--text-secondary)]">
                    No skill gap recommendations needed based on extracted requirements.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <BookOpen className="h-4 w-4 text-blue-400" />
                      Interactive Learning Roadmap
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {completedCount}/{result.learning_roadmap.length} weeks completed
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="no-print"
                    onClick={handleExportRoadmapMd}
                  >
                    <FileDown className="h-4 w-4" />
                    Export roadmap.md
                  </Button>
                </div>
                {result.learning_roadmap.length > 0 && (
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all"
                      style={{
                        width: `${Math.round((completedCount / result.learning_roadmap.length) * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </CardHeader>
              <CardContent>
                <ol className="relative space-y-3 border-l border-blue-500/30 pl-5">
                  {result.learning_roadmap.map((step) => {
                    const weekKey = `week-${step.week}-${step.topic}`;
                    const isDone = Boolean(completedWeeks[weekKey]);
                    return (
                      <li key={step.week} className="relative">
                        <span
                          className={`absolute -left-[27px] top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-[var(--bg-card)] ${
                            isDone ? "bg-emerald-500" : "bg-blue-500"
                          }`}
                        />
                        <label
                          className={`block rounded-xl bg-[var(--bg-muted)]/60 p-3 space-y-1 cursor-pointer transition-opacity ${
                            isDone ? "opacity-70" : ""
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant={isDone ? "success" : "default"}>
                                Week {step.week}
                              </Badge>
                              {step.target_skill && (
                                <span className="text-xs font-medium text-[var(--text-secondary)]">
                                  {step.target_skill}
                                </span>
                              )}
                            </div>
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => toggleWeekCompleted(weekKey)}
                              aria-label={`Mark Week ${step.week} complete`}
                              className="h-4 w-4 rounded accent-emerald-500 cursor-pointer"
                            />
                          </div>
                          <h4 className={`font-semibold text-sm ${isDone ? "line-through" : ""}`}>
                            {step.topic}
                          </h4>
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            {step.task}
                          </p>
                        </label>
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileCheck2 className="h-4 w-4 text-emerald-400" />
                  Resume Improvement Suggestions
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="divide-y divide-[var(--border-subtle)]">
                  {result.resume_improvements.map((imp, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-400 light:text-blue-700">
                        {imp.section}
                      </span>
                      <p className="text-xs sm:text-sm text-[var(--text-primary)]">{imp.suggestion}</p>
                      {imp.rationale && (
                        <p className="text-xs text-[var(--text-secondary)]">{imp.rationale}</p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Limitations &amp; Responsible Use
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 pt-0">
                {result.limitations.map((lim, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                    <span className="leading-relaxed">{lim}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 4: Inline Resume Evidence Highlighter */}
      {activeTab === "highlighter" && resumeText && (
        <ResumeEvidenceHighlighter
          resumeText={resumeText}
          matchingSkills={result.matching_skills}
          preferredMatches={result.preferred_skill_matches}
          defaultExpanded={true}
        />
      )}
    </section>
  );
}
