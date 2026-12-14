"use client";

import { Fragment } from "react";

function renderInlineFormatting(text: string): React.ReactNode[] {
  // Parse **bold** and `code` cleanly without rendering raw symbols
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-blue-500/15 px-1 py-0.5 font-mono text-[11px] text-blue-300 light:text-blue-700"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function FormattedChatMessage({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];
  let quoteBuffer: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletBuffer.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-ul`} className="my-1.5 space-y-1 pl-4 list-disc marker:text-blue-400">
        {bulletBuffer.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInlineFormatting(item)}
          </li>
        ))}
      </ul>
    );
    bulletBuffer = [];
  };

  const flushQuotes = (keyPrefix: string) => {
    if (quoteBuffer.length === 0) return;
    blocks.push(
      <div
        key={`${keyPrefix}-q`}
        className="my-1.5 rounded-lg border-l-2 border-emerald-400/70 bg-emerald-500/5 px-3 py-2 space-y-1 text-[var(--text-secondary)]"
      >
        {quoteBuffer.map((qLine, idx) => (
          <p key={idx} className="leading-relaxed">
            {renderInlineFormatting(qLine)}
          </p>
        ))}
      </div>
    );
    quoteBuffer = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    const keyPrefix = `b-${index}`;

    if (!trimmed) {
      flushBullets(keyPrefix);
      flushQuotes(keyPrefix);
      return;
    }

    // Handle blockquote lines (`> ...` or `> • ...`)
    if (trimmed.startsWith(">")) {
      flushBullets(keyPrefix);
      const inner = trimmed.replace(/^>+\s*/, "").replace(/^[•\-*]\s*/, "").trim();
      if (inner) quoteBuffer.push(inner);
      return;
    }

    flushQuotes(keyPrefix);

    // Handle markdown headings (`#`, `##`, `###`, `####`)
    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushBullets(keyPrefix);
      blocks.push(
        <p
          key={`${keyPrefix}-h`}
          className="mt-2 mb-1 font-semibold text-[var(--text-primary)] tracking-tight"
        >
          {renderInlineFormatting(headingMatch[1])}
        </p>
      );
      return;
    }

    // Handle bullet items (`- `, `* `, `• `)
    const bulletMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
    if (bulletMatch) {
      bulletBuffer.push(bulletMatch[1]);
      return;
    }

    // Handle numbered list items (`1. ...`)
    const numMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
    if (numMatch) {
      flushBullets(keyPrefix);
      blocks.push(
        <p key={`${keyPrefix}-n`} className="my-1 leading-relaxed">
          <span className="mr-1.5 font-semibold text-blue-400 light:text-blue-600">
            {numMatch[1]}
          </span>
          {renderInlineFormatting(numMatch[2])}
        </p>
      );
      return;
    }

    flushBullets(keyPrefix);
    blocks.push(
      <p key={`${keyPrefix}-p`} className="my-1 leading-relaxed">
        {renderInlineFormatting(trimmed)}
      </p>
    );
  });

  flushBullets("end");
  flushQuotes("end");

  return <div className="space-y-0.5 text-xs">{blocks}</div>;
}
