"use client";

import {
  Children,
  isValidElement,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Accordion,
  Card,
  CodeBlock,
  CodeGroup as MintlifyCodeGroup,
  Columns,
  Note,
  Steps as MintlifySteps,
  Tabs,
  Tip,
  Warning,
  Info,
} from "@mintlify/components";
import { CodeBlockScroll } from "@/components/code-block-scroll";
import { parseFenceMeta } from "./fence-meta";

export { Accordion, Card, Columns, Note, Tabs, Tip, Warning, Info };

export const Check = Tip;


// Static sub-properties (Accordion.Group, Steps.Item, Tabs.Item) must be
// pulled out and re-exported individually here, in the same module scope
// where they still resolve correctly — reading them off an import crossing
// the client boundary elsewhere returns undefined.
export const AccordionGroup = Accordion.Group;
export const StepItem = MintlifySteps.Item;
export const TabItem = Tabs.Item;

/**
 * @mintlify/components' Steps maps its children as `({ props }) => ...`
 * without filtering non-element children first (unlike Tabs, which does)
 * — MDX compilation inserts whitespace-only text nodes between sibling
 * <Step> tags, which crashes that destructure. Filtering to real elements
 * here works around the upstream gap.
 */
export function Steps({ children, ...props }: ComponentProps<typeof MintlifySteps>) {
  const filtered = Children.toArray(children).filter(isValidElement);
  return <MintlifySteps {...props}>{filtered as ComponentProps<typeof MintlifySteps>["children"]}</MintlifySteps>;
}

/** Hover-reveal copy-link icon next to section headings — ids come from
 * rehype-slug, already wired into the MDX pipeline. */
function makeHeading(Tag: "h2" | "h3") {
  return function Heading({
    id,
    children,
    ...props
  }: ComponentProps<"h2">) {
    const [copied, setCopied] = useState(false);

    async function copyLink() {
      if (!id) return;
      const url = `${window.location.origin}${window.location.pathname}#${id}`;
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.location.hash = id;
        setTimeout(() => setCopied(false), 1500);
      } catch {
        window.location.hash = id;
      }
    }

    return (
      <Tag id={id} className="group scroll-mt-24" {...props}>
        {children}
        {id && (
          <button
            type="button"
            onClick={copyLink}
            aria-label="Copy link to section"
            className="ml-2 align-middle text-gray-400 opacity-0 transition-opacity group-hover:opacity-100 hover:text-primary dark:text-gray-600 dark:hover:text-primary-light"
          >
            {copied ? "✓" : "#"}
          </button>
        )}
      </Tag>
    );
  };
}

export const H2 = makeHeading("h2");
export const H3 = makeHeading("h3");

function codeBlockText(children: ReactNode): string {
  return String(children ?? "").replace(/\n$/, "");
}

function fenceLanguage(className: string | undefined): string {
  const language = /language-(\w+)/.exec(className ?? "")?.[1];
  return !language || language === "text" ? "plaintext" : language;
}

type CodeElementProps = {
  className?: string;
  children?: ReactNode;
  meta?: string;
};

/**
 * Plain fenced code blocks compile to <pre><code className="language-xxx">,
 * not a <CodeBlock> tag. Bridges that to @mintlify/components' CodeBlock,
 * which does its own syntax highlighting internally (raw code + a language
 * string in) — mirroring what CodeGroup's own source does for the same
 * reason.
 */
export function Pre({ children }: { children?: ReactNode }) {
  const codeElement = isValidElement<CodeElementProps>(children)
    ? (children as ReactElement<CodeElementProps>)
    : null;

  if (!codeElement) {
    return <pre>{children}</pre>;
  }

  const language = fenceLanguage(codeElement.props.className);
  const rawCode = codeBlockText(codeElement.props.children);

  return (
    <CodeBlockScroll>
      <CodeBlock language={language} {...parseFenceMeta(codeElement.props.meta)}>
        {rawCode}
      </CodeBlock>
    </CodeBlockScroll>
  );
}

/**
 * Tabbed code blocks. Every child must be a fenced code block whose fence
 * meta is the tab label (```rust Anchor); anything else throws, since an
 * unlabeled tab cannot be rendered.
 */
export function CodeGroup({ children }: { children?: ReactNode }) {
  const blocks = Children.toArray(children)
    .filter(isValidElement)
    .map((child) => {
      const pre = child as ReactElement<{ children?: ReactNode }>;
      const code = isValidElement<CodeElementProps>(pre.props.children)
        ? pre.props.children
        : null;
      if (!code) {
        throw new Error(
          "Naclac Error: <CodeGroup> children must be fenced code blocks. Remove other elements from the group."
        );
      }
      const meta = parseFenceMeta(code.props.meta);
      if (!meta.filename) {
        throw new Error(
          "Naclac Error: a code block inside <CodeGroup> has no tab label. Add it after the language, e.g. ```rust Anchor."
        );
      }
      const language = fenceLanguage(code.props.className);
      const rawCode = codeBlockText(code.props.children);
      return (
        <CodeBlock key={meta.filename} language={language} {...meta}>
          {rawCode}
        </CodeBlock>
      );
    });

  return <MintlifyCodeGroup>{blocks}</MintlifyCodeGroup>;
}

