// The page action menu next to each page title: a "Copy page" button with a
// dropdown for viewing the page as Markdown and opening it in AI assistants.
// Every action works from the page's generated `<page>.md` file.
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ContextualOption } from "@/content/nav";

type ActionContext = { markdownPath: string; pagePath: string; origin: string };

type Action = {
  title: string;
  description: string;
  icon: ReactNode;
  external: boolean;
  run: (context: ActionContext) => void | Promise<void>;
};

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4 shrink-0"
    >
      {children}
    </svg>
  );
}

const CLIPBOARD = (
  <Svg>
    <rect x="8" y="2" width="8" height="4" rx="1" />
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
  </Svg>
);
const MARKDOWN = (
  <Svg>
    <rect x="2.5" y="5" width="19" height="14" rx="2" />
    <path d="M6 15V9l3 3.5L12 9v6M16 9v6m0 0-2-2m2 2 2-2" />
  </Svg>
);
const SPARKLE = (
  <Svg>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
  </Svg>
);

function askAssistant(url: (prompt: string) => string, useMarkdown: boolean) {
  return ({ markdownPath, pagePath, origin }: ActionContext) => {
    const target = `${origin}${useMarkdown ? markdownPath : pagePath}`;
    window.open(url(`Read from ${target} so I can ask questions about it.`), "_blank", "noopener");
  };
}

const ACTIONS: Record<ContextualOption, Action> = {
  copy: {
    title: "Copy page",
    description: "Copy page as Markdown for LLMs",
    icon: CLIPBOARD,
    external: false,
    run: async ({ markdownPath }) => {
      const response = await fetch(markdownPath);
      if (!response.ok) throw new Error(`Could not load ${markdownPath} (${response.status}).`);
      await navigator.clipboard.writeText(await response.text());
    },
  },
  view: {
    title: "View as Markdown",
    description: "View this page as plain text",
    icon: MARKDOWN,
    external: true,
    run: ({ markdownPath }) => {
      window.open(markdownPath, "_blank", "noopener");
    },
  },
  chatgpt: {
    title: "Open in ChatGPT",
    description: "Ask questions about this page",
    icon: SPARKLE,
    external: true,
    run: askAssistant((prompt) => `https://chat.openai.com/?hints=search&q=${encodeURIComponent(prompt)}`, false),
  },
  claude: {
    title: "Open in Claude",
    description: "Ask questions about this page",
    icon: SPARKLE,
    external: true,
    run: askAssistant((prompt) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}`, true),
  },
  perplexity: {
    title: "Open in Perplexity",
    description: "Ask questions about this page",
    icon: SPARKLE,
    external: true,
    run: askAssistant((prompt) => `https://www.perplexity.ai/search?q=${encodeURIComponent(prompt)}`, true),
  },
};

function markdownPathFor(pathname: string): string {
  const clean = pathname.replace(/\/+$/, "");
  return clean === "" ? "/index.md" : `${clean}.md`;
}

export function ContextMenu({
  options,
  className = "items-center shrink-0 min-w-[156px] justify-end ml-auto hidden sm:flex",
}: {
  options: ContextualOption[];
  className?: string;
}) {
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  if (options.length === 0) return null;

  async function run(option: ContextualOption) {
    setOpen(false);
    const context: ActionContext = {
      markdownPath: markdownPathFor(pathname),
      pagePath: pathname,
      origin: window.location.origin,
    };
    try {
      await ACTIONS[option].run(context);
      if (option === "copy") setStatus("copied");
    } catch (error) {
      console.error(error);
      if (option === "copy") setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2000);
  }

  const primary = options[0];
  const primaryAction = ACTIONS[primary];
  const primaryLabel =
    primary === "copy" && status === "copied" ? "Copied!" : primary === "copy" && status === "failed" ? "Copy failed" : primaryAction.title;

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => run(primary)}
        aria-label={primaryAction.title}
        className="rounded-l-xl px-3 text-gray-700 dark:text-gray-300 py-1.5 border border-gray-200 dark:border-white/[0.07] bg-background-light dark:bg-background-dark hover:bg-gray-600/5 dark:hover:bg-gray-200/5 border-r-0 cursor-pointer"
      >
        <div className="flex items-center gap-2 text-sm text-center font-medium">
          {primaryAction.icon}
          <span>{primaryLabel}</span>
        </div>
      </button>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More actions"
        onClick={() => setOpen((value) => !value)}
        className="group py-0.5 gap-1 text-sm text-gray-950/50 dark:text-white/50 rounded-none rounded-r-xl border flex items-center justify-center h-[34px] border-gray-200 aspect-square dark:border-white/[0.07] bg-background-light dark:bg-background-dark hover:bg-gray-600/5 dark:hover:bg-gray-200/5 cursor-pointer"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={"size-3 shrink-0 text-gray-400 group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-400 transition-transform " + (open ? "-rotate-90" : "rotate-90")}
        >
          <path d="M6.5 2.75L12.75 9L6.5 15.25" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-[17.5rem] rounded-2xl border border-gray-200 dark:border-white/[0.07] bg-background-light dark:bg-background-dark p-1 shadow-xl shadow-gray-500/5 dark:shadow-none"
        >
          {options.map((option) => {
            const action = ACTIONS[option];
            return (
              <button
                key={option}
                type="button"
                role="menuitem"
                onClick={() => run(option)}
                className="flex w-full items-start gap-1 rounded-xl px-1.5 py-1.5 text-left text-sm text-gray-950/50 dark:text-white/50 hover:text-gray-950/75 dark:hover:text-white/75 hover:bg-gray-600/5 dark:hover:bg-gray-200/5 focus-visible:bg-gray-600/5 dark:focus-visible:bg-gray-200/5 cursor-pointer"
              >
                <div className="mt-1 rounded-md border border-gray-200 p-1.5 dark:border-white/[0.07]">{action.icon}</div>
                <div className="flex min-w-0 flex-col px-1">
                  <div className="flex items-center gap-1 text-sm font-medium text-gray-800 dark:text-gray-300">
                    {action.title}
                    {action.external && (
                      <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-2.5 text-gray-400 dark:text-gray-500">
                        <path d="M3.5 8.5l5-5M4 3.5h4.5V8" />
                      </svg>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{action.description}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
