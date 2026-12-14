"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Play, ScanSearch, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-[var(--text-primary)]"
        >
          <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 text-white shadow-sm">
            <ScanSearch className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <span className="text-sm sm:text-lg whitespace-nowrap">
            CareerLens <span className="text-[var(--accent-success-text)]">AI</span>
          </span>
        </Link>

        <nav aria-label="Primary Navigation" className="flex shrink-0 items-center gap-1 sm:gap-2.5">
          <Link
            href="/"
            className={cn(
              "rounded-lg px-2 py-1.5 text-xs sm:px-3 sm:text-sm font-medium transition-colors whitespace-nowrap",
              pathname === "/"
                ? "text-[var(--text-primary)] bg-blue-500/15 border border-blue-500/25"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            Overview
          </Link>
          <Link
            href="/analyze"
            className={cn(
              "rounded-lg px-2 py-1.5 text-xs sm:px-3 sm:text-sm font-medium transition-colors whitespace-nowrap",
              pathname === "/analyze"
                ? "text-[var(--text-primary)] bg-blue-500/15 border border-blue-500/25"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            Workspace
          </Link>
          <Link href="/analyze?sample=true" className="inline-flex">
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label="Try Live Sample"
              title="Try Live Sample"
              className="h-8 w-8 p-0 sm:h-8 sm:w-auto sm:px-3"
            >
              <Play className="h-3.5 w-3.5 text-[var(--accent-success-text)]" />
              <span className="hidden sm:inline">Live Sample</span>
            </Button>
          </Link>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 sm:h-9 sm:w-9"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-blue-600" />
            )}
          </Button>
        </nav>
      </div>
    </header>
  );
}
