// The <Prompt> docs component: a card showing a ready-made AI prompt that
// readers copy or open in an AI tool.
"use client";

import { useRef, useState, type ReactNode } from "react";

const ACTIONS = ["copy", "cursor"] as const;

const OPEN_IN = [
  { name: "Claude", url: (text: string) => `https://claude.ai/new?q=${encodeURIComponent(text)}` },
  { name: "ChatGPT", url: (text: string) => `https://chat.openai.com/?q=${encodeURIComponent(text)}` },
  { name: "Cursor", url: (text: string) => `https://cursor.com/link/prompt?text=${encodeURIComponent(text)}` },
];

const INLINE = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g;

/** Renders the Markdown subset a Prompt description supports: links, bold, italic and inline code. */
function renderDescription(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = nodes.length;
    if (match[1] !== undefined) {
      nodes.push(
        <a key={key} href={match[2]} className="underline">
          {match[1]}
        </a>
      );
    } else if (match[3] !== undefined) {
      nodes.push(<strong key={key}>{match[3]}</strong>);
    } else if (match[4] !== undefined) {
      nodes.push(<em key={key}>{match[4]}</em>);
    } else {
      nodes.push(<code key={key}>{match[5]}</code>);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function elementText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? "";
    const list = node.parentElement?.tagName;
    return (list === "UL" || list === "OL") && text.trim() === "" ? "" : text;
  }
  if (!(node instanceof HTMLElement)) return "";
  const inner = Array.from(node.childNodes).map(elementText).join("");
  if (node.tagName === "LI") return `- ${inner.trim()}\n`;
  if (node.tagName === "P" || node.tagName === "UL" || node.tagName === "OL") return `${inner.trim()}\n\n`;
  return inner;
}

export function Prompt({
  description,
  actions = ["copy"],
  className,
  children,
}: {
  description?: string;
  actions?: string[];
  className?: string;
  children?: ReactNode;
}) {
  if (!description) throw new Error('<Prompt> needs a "description" prop.');
  for (const action of actions) {
    if (!(ACTIONS as readonly string[]).includes(action)) {
      throw new Error(`<Prompt> action "${action}" is not supported. Use "copy" or "cursor".`);
    }
  }
  const body = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(false);

  const promptText = () => elementText(body.current as Node).trim();

  return (
    <div
      className={`my-4 rounded-2xl border border-stone-200 p-4 dark:border-stone-800 ${className ?? ""}`}
      data-component-part="prompt"
    >
      <p className="mb-2 text-sm font-medium text-stone-900 dark:text-stone-100">{renderDescription(description)}</p>
      <div
        ref={body}
        className={`text-sm text-stone-600 dark:text-stone-400 ${expanded ? "" : "line-clamp-4"}`}
      >
        {children}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          className="rounded-lg border border-stone-200 px-3 py-1 text-xs dark:border-stone-800"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Show less" : "Show all"}
        </button>
        {actions.includes("copy") && (
          <button
            type="button"
            className="rounded-lg border border-stone-200 px-3 py-1 text-xs dark:border-stone-800"
            onClick={async () => {
              await navigator.clipboard.writeText(promptText());
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        )}
        {actions.includes("cursor") && (
          <div className="relative">
            <button
              type="button"
              className="rounded-lg border border-stone-200 px-3 py-1 text-xs dark:border-stone-800"
              aria-expanded={menu}
              onClick={() => setMenu((value) => !value)}
            >
              Open in
            </button>
            {menu && (
              <div className="absolute left-0 top-full z-50 mt-1 flex min-w-32 flex-col rounded-xl border border-stone-200 bg-white p-1 text-xs shadow-lg dark:border-stone-800 dark:bg-stone-950">
                {OPEN_IN.map((target) => (
                  <a
                    key={target.name}
                    href={target.url(promptText())}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg px-3 py-1.5 no-underline! hover:bg-stone-100 dark:hover:bg-stone-900"
                  >
                    {target.name}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
