"use client";

import { useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  Layers,
  RotateCcw,
  TrendingUp,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ResultsDashboard } from "@/components/dashboard/results-dashboard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalysisResponse, CompareRolesResponse } from "@/types/analysis";

const SHORT_ROLE_LABELS: Record<string, string> = {
  "Machine Learning Engineer": "ML Engineer",
  "Backend Developer": "Backend Dev",
  "Software Developer": "Software Dev",
};

interface MultiRoleDashboardProps {
  comparison: CompareRolesResponse;
  resumeText: string;
  onOpenAiBubble?: () => void;
  onReset: () => void;
}

export function MultiRoleDashboard({
  comparison,
  resumeText,
  onOpenAiBubble,
  onReset,
}: MultiRoleDashboardProps) {
  const [selectedRoleResult, setSelectedRoleResult] = useState<AnalysisResponse | null>(null);

  if (selectedRoleResult) {
    return (
      <div className="space-y-4">
        <div className="no-print">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedRoleResult(null)}
          >
            &larr; Back to Multi-Role Comparison
          </Button>
        </div>
        <ResultsDashboard
          result={selectedRoleResult}
          resumeText={resumeText}
          onOpenAiBubble={onOpenAiBubble}
          onReset={onReset}
        />
      </div>
    );
  }

  const chartData = comparison.results.map((r) => ({
    role: r.job_title,
    Coverage: r.skill_coverage.available && r.skill_coverage.percentage !== null ? r.skill_coverage.percentage : 0,
    Matched: r.skill_coverage.matched_count,
    Missing: r.missing_skills.length,
  }));

  const multiRoleGaps = comparison.shared_missing_skills.filter((item) => item.role_count >= 2);

  const handleDownloadComparisonJson = () => {
    const blob = new Blob([JSON.stringify(comparison, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "careerlens-multi-role-comparison.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Multi-Role Comparison Dashboard" className="space-y-6">
      {/* Header Banner */}
      <Card className="border-blue-500/25 bg-gradient-to-br from-blue-500/10 via-transparent to-emerald-500/10">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">
                <Layers className="h-3 w-3" />
                Multi-Role Comparison ({comparison.results.length} Roles)
              </Badge>
              {comparison.best_fit_role && (
                <Badge variant="success">
                  <Trophy className="h-3 w-3" />
                  Strongest Alignment Today: {comparison.best_fit_role}
                </Badge>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Cross-Role Skill Coverage &amp; Shared Gaps
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Compare how one resume aligns across target roles and identify high-leverage skills that unlock multiple roles at once.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleDownloadComparisonJson}>
              <Download className="h-4 w-4" />
              Download JSON
            </Button>
            <Button type="button" size="sm" onClick={onReset}>
              <RotateCcw className="h-4 w-4" />
              New Comparison
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Coverage Comparison Chart & High-Leverage Missing Skills */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Skill Coverage Across Target Roles (%)</CardTitle>
            <CardDescription>
              Deterministic required-skill coverage percentage per role
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis
                    dataKey="role"
                    interval={0}
                    tickFormatter={(value: string) => SHORT_ROLE_LABELS[value] ?? value}
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                  />
                  <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "rgba(148,163,184,0.25)",
                      borderRadius: "0.75rem",
                      color: "#f1f5f9",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="Coverage" radius={[8, 8, 0, 0]} isAnimationActive={false}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.role}
                        fill={entry.role === comparison.best_fit_role ? "#10b981" : "#3b82f6"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              High-Leverage Missing Skills
            </CardTitle>
            <CardDescription>
              Single missing skills that unlock multiple target roles simultaneously
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {multiRoleGaps.length > 0 ? (
              multiRoleGaps.map((item) => (
                <div key={item.skill} className="surface-muted rounded-xl p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{item.skill}</span>
                      <Badge variant="secondary">{item.category}</Badge>
                    </div>
                    <Badge variant="warning">Unlocks {item.role_count} roles</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Required in: {item.missing_in_roles.join(", ")}
                  </p>
                </div>
              ))
            ) : comparison.shared_missing_skills.length > 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs text-[var(--text-secondary)]">
                  No single missing skill spans 2+ selected roles. Role-specific gaps:
                </p>
                {comparison.shared_missing_skills.slice(0, 5).map((item) => (
                  <div key={item.skill} className="surface-muted rounded-xl p-3 flex items-center justify-between text-xs">
                    <span className="font-semibold">{item.skill}</span>
                    <span className="text-[var(--text-secondary)]">{item.missing_in_roles.join(", ")}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300 light:text-emerald-800">
                Zero missing required skills across all compared roles!
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Side-by-Side Role Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {comparison.results.map((res) => {
          const isBest = comparison.best_fit_role === res.job_title;
          return (
            <Card
              key={res.job_title}
              className={
                isBest
                  ? "border-emerald-500/40 bg-emerald-500/5 flex flex-col justify-between"
                  : "flex flex-col justify-between"
              }
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">{res.job_title}</CardTitle>
                  {isBest && (
                    <Badge variant="success">
                      <Award className="h-3 w-3" />
                      Top Fit
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs">
                  {res.company_name || "Target Role"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="surface-muted rounded-xl p-4 text-center">
                    <p
                      className={`text-3xl font-bold tabular-nums ${
                        isBest
                          ? "text-[var(--accent-success-text)]"
                          : "text-[var(--accent-info-text)]"
                      }`}
                    >
                      {res.skill_coverage.available && res.skill_coverage.percentage !== null
                        ? `${res.skill_coverage.percentage}%`
                        : "N/A"}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                      {res.skill_coverage.formula}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="surface-muted rounded-lg p-2.5 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span>{res.skill_coverage.matched_count} Matched</span>
                    </div>
                    <div className="surface-muted rounded-lg p-2.5 flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                      <span>{res.missing_skills.length} Missing</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Missing Required Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {res.missing_skills.length > 0 ? (
                        res.missing_skills.map((skill) => (
                          <Badge key={skill} variant="danger">
                            {skill}
                          </Badge>
                        ))
                      ) : (
                        <Badge variant="success">All Required Matched</Badge>
                      )}
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full mt-2"
                  onClick={() => setSelectedRoleResult(res)}
                >
                  Open Full Role Report
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
