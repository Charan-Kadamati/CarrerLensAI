"use client";

import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { AnalysisResponse } from "@/types/analysis";

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  "Programming Languages": "Languages",
  "Frameworks & Libraries": "Frameworks",
  Databases: "Databases",
  "AI & Machine Learning": "AI & ML",
  "Cloud Platforms": "Cloud",
  "DevOps & Infrastructure": "DevOps",
  "Development Tools": "Dev Tools",
  "Other Technical": "Other",
};

export function shortCategoryLabel(category: string): string {
  return SHORT_CATEGORY_LABELS[category] ?? category;
}

interface SkillCategoryRadarProps {
  result: AnalysisResponse;
}

export function SkillCategoryRadar({ result }: SkillCategoryRadarProps) {
  const matchedSet = new Set(result.matching_skills.map((m) => m.skill.toLowerCase()));
  const domainMap = new Map<string, { domain: string; Required: number; Matched: number }>();

  for (const skill of result.job_requirements.required_skills) {
    const fullCategory = result.skill_categories?.[skill] ?? "Other Technical";
    const domain = shortCategoryLabel(fullCategory);
    const entry = domainMap.get(domain) ?? { domain, Required: 0, Matched: 0 };
    entry.Required += 1;
    if (matchedSet.has(skill.toLowerCase())) {
      entry.Matched += 1;
    }
    domainMap.set(domain, entry);
  }

  // Ensure at least 3 axes for a clean radar polygon when fewer domains exist
  const data = Array.from(domainMap.values());
  if (data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-[var(--text-secondary)]">
        No categorized required skills found for domain radar.
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="60%" data={data}>
          <PolarGrid stroke="rgba(148,163,184,0.22)" />
          <PolarAngleAxis dataKey="domain" tick={{ fill: "#94a3b8", fontSize: 10 }} />
          <PolarRadiusAxis allowDecimals={false} tick={{ fill: "#94a3b8", fontSize: 10 }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f172a",
              borderColor: "rgba(148,163,184,0.25)",
              borderRadius: "0.75rem",
              color: "#f1f5f9",
              fontSize: "12px",
            }}
          />
          <Radar
            name="Required"
            dataKey="Required"
            stroke="#3b82f6"
            fill="#3b82f6"
            fillOpacity={0.2}
            isAnimationActive={false}
          />
          <Radar
            name="Matched"
            dataKey="Matched"
            stroke="#10b981"
            fill="#10b981"
            fillOpacity={0.35}
            isAnimationActive={false}
          />
          <Legend wrapperStyle={{ fontSize: "11px" }} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
