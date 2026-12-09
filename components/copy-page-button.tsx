// File: website/naclac-docs/components/copy-page-button.tsx
// Purpose: Header action button providing instant page markdown/link copying matching Mintlify.

"use client";

import { useState } from "react";

/** Interactive copy button placed adjacent to page titles. */
export function CopyPageButton({
  className = "items-center shrink-0 min-w-[156px] justify-end ml-auto hidden sm:flex",
}: {
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard write failures in unsupported contexts
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        id="page-context-menu-button"
        onClick={handleCopy}
        aria-label="Copy page"
        className="rounded-l-xl px-3 text-gray-700 dark:text-gray-300 py-1.5 border border-gray-200 dark:border-white/[0.07] bg-white dark:bg-[rgb(var(--background-dark))] hover:bg-gray-600/5 dark:hover:bg-gray-200/5 border-r-0 cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-2 text-sm text-center font-medium">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-4 shrink-0"
          >
            <rect x="8" y="2" width="8" height="4" rx="1" />
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          </svg>
          <span>{copied ? "Copied!" : "Copy page"}</span>
        </div>
      </button>
      <button
        type="button"
        aria-haspopup="menu"
        aria-label="More actions"
        onClick={handleCopy}
        className="group py-0.5 gap-1 text-sm text-gray-950/50 dark:text-white/50 group-hover:text-gray-950/70 dark:group-hover:text-white/70 rounded-none rounded-r-xl border flex items-center justify-center h-[34px] border-gray-200 aspect-square dark:border-white/[0.07] bg-white dark:bg-[rgb(var(--background-dark))] hover:bg-gray-600/5 dark:hover:bg-gray-200/5 cursor-pointer transition-colors"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-3 text-gray-400 group-hover:text-gray-600 dark:text-gray-600 dark:group-hover:text-gray-400 shrink-0 rotate-90"
        >
          <path d="M6.5 2.75L12.75 9L6.5 15.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
