import { ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="no-print border-t border-[var(--border-subtle)] py-8 mt-16">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 text-sm text-[var(--text-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-indigo-400 light:text-indigo-600 shrink-0" />
          <span>
            CareerLens AI is a candidate self-improvement tool. Documents are processed in memory and never stored.
          </span>
        </div>
        <span className="text-xs">
          Transparent Skill Coverage &bull; Evidence-Grounded Analysis
        </span>
      </div>
    </footer>
  );
}
