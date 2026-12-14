"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import type { SkillCoverage } from "@/types/analysis";

interface SkillCoverageChartProps {
  coverage: SkillCoverage;
}

export function SkillCoverageChart({ coverage }: SkillCoverageChartProps) {
  const pct =
    coverage.available && coverage.percentage !== null
      ? Math.max(0, Math.min(100, coverage.percentage))
      : 0;

  const activeColor =
    pct >= 75 ? "#10b981" : pct >= 45 ? "#3b82f6" : "#f59e0b";

  const data = coverage.available
    ? [
        { name: "Matched", value: pct },
        { name: "Remaining", value: Math.max(0, 100 - pct) },
      ]
    : [{ name: "Unavailable", value: 100 }];

  const fillColors = coverage.available
    ? [activeColor, "rgba(148, 163, 184, 0.18)"]
    : ["rgba(148, 163, 184, 0.2)", "rgba(148, 163, 184, 0.2)"];

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-48 w-48">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={82}
              startAngle={90}
              endAngle={-270}
              dataKey="value"
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((entry, idx) => (
                <Cell key={entry.name} fill={fillColors[idx]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-3xl font-bold tabular-nums tracking-tight text-[var(--text-primary)]">
            {coverage.available && coverage.percentage !== null
              ? `${coverage.percentage}%`
              : "N/A"}
          </span>
          <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            {coverage.label}
          </span>
        </div>
      </div>

      <p className="mt-2 text-center font-mono text-xs text-[var(--text-secondary)]">
        {coverage.formula}
      </p>
      <p className="mt-1 text-center text-[11px] text-[var(--text-secondary)]">
        Required skill alignment only &mdash; not an ATS or hiring score.
      </p>
    </div>
  );
}
