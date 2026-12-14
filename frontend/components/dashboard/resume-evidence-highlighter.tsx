"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Highlighter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PreferredSkillMatch, SkillMatch } from "@/types/analysis";

interface ResumeEvidenceHighlighterProps {
  resumeText: string;
  matchingSkills: SkillMatch[];
  preferredMatches: PreferredSkillMatch[];
  defaultExpanded?: boolean;
}

interface HighlightTerm {
  term: string;
  canonical: string;
  tier: "required" | "preferred";
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedLine(
  line: string,
  terms: HighlightTerm[]
): React.ReactNode {
  if (!line.trim() || terms.length === 0) {
    return line;
  }

  const patternBody = terms.map((t) => escapeRegExp(t.term)).join("|");
  const regex = new RegExp(`(?<![A-Za-z0-9_])(${patternBody})(?![A-Za-z0-9_+#])`, "gi");

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const matchedText = match[0];
    const meta = terms.find(
      (t) => t.term.toLowerCase() === matchedText.toLowerCase()
    );
    const isRequired = meta?.tier !== "preferred";

    nodes.push(
      <mark
        key={`hl-${keyCounter++}`}
        title={meta ? `Matched ${meta.tier} skill: ${meta.canonical}` : "Matched skill"}
        className={
          isRequired
            ? "rounded px-1 py-0.5 font-medium bg-emerald-500/25 text-emerald-200 light:bg-emerald-200/80 light:text-emerald-950"
            : "rounded px-1 py-0.5 font-medium bg-indigo-500/25 text-indigo-200 light:bg-indigo-200/80 light:text-indigo-950"
        }
      >
        {matchedText}
      </mark>
    );
    lastIndex = match.index + matchedText.length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes.length > 0 ? nodes : line;
}

export function ResumeEvidenceHighlighter({
  resumeText,
  matchingSkills,
  preferredMatches,
  defaultExpanded = false,
}: ResumeEvidenceHighlighterProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [tierFilter, setTierFilter] = useState<"all" | "required">("all");

  const highlightTerms = useMemo(() => {
    const map = new Map<string, HighlightTerm>();
    for (const item of matchingSkills) {
      map.set(item.skill.toLowerCase(), {
        term: item.skill,
        canonical: item.skill,
        tier: "required",
      });
      if (item.matched_via) {
        map.set(item.matched_via.toLowerCase(), {
          term: item.matched_via,
          canonical: item.skill,
          tier: "required",
        });
      }
    }
    if (tierFilter === "all") {
      for (const pref of preferredMatches) {
        if (!map.has(pref.skill.toLowerCase())) {
          map.set(pref.skill.toLowerCase(), {
            term: pref.skill,
            canonical: pref.skill,
            tier: "preferred",
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.term.length - a.term.length);
  }, [matchingSkills, preferredMatches, tierFilter]);

  if (!resumeText.trim()) {
    return null;
  }

  const lines = resumeText.split("\n");

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Highlighter className="h-5 w-5 text-emerald-400" />
              Resume Evidence Highlighter
            </CardTitle>
            <CardDescription className="mt-1">
              Inspect matched required and preferred skill phrases inline inside your resume text
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
          >
            {expanded ? (
              <>
                <ChevronUp className="h-4 w-4" />
                Hide Highlighted Resume
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" />
                Show Highlighted Resume
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="success">Required Skill Highlight</Badge>
              <Badge variant="default">Preferred Skill Highlight</Badge>
            </div>

            <div className="surface-muted inline-flex rounded-xl p-1">
              <button
                type="button"
                onClick={() => setTierFilter("all")}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  tierFilter === "all"
                    ? "bg-indigo-600 text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                All Matches ({matchingSkills.length + preferredMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setTierFilter("required")}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  tierFilter === "required"
                    ? "bg-emerald-600 text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Required Only ({matchingSkills.length})
              </button>
            </div>
          </div>

          <div className="surface-muted max-h-96 overflow-y-auto rounded-xl p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {lines.map((line, idx) => (
              <Fragment key={idx}>
                {renderHighlightedLine(line, highlightTerms)}
                {idx < lines.length - 1 ? "\n" : null}
              </Fragment>
            ))}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
