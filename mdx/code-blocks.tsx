// Server-side MDX components for fenced code blocks. They read the fence's
// language, text and meta while the MDX element tree is still fully
// available, then hand the client components plain serializable data.

import { Children, isValidElement, type ReactNode } from "react";
import { parseFenceMeta } from "./fence-meta";
import { MermaidDiagram } from "./mermaid-diagram";
import { CodeBlockView, CodeGroupView, type CodeBlockData } from "./mdx-components";

type CodeElementProps = {
  className?: string;
  children?: ReactNode;
  meta?: string;
};

function fenceLanguage(className: string | undefined): string {
  const language = /language-(\w+)/.exec(className ?? "")?.[1];
  return !language || language === "text" ? "plaintext" : language;
}

function readFence(props: CodeElementProps): CodeBlockData {
  return {
    language: fenceLanguage(props.className),
    code: String(props.children ?? "").replace(/\n$/, ""),
    meta: parseFenceMeta(props.meta),
  };
}

/**
 * Component for `pre`. A fenced block compiles to `<pre><code …>`; this
 * renders it with the highlighted code block. A `pre` without a `code`
 * element (raw HTML in MDX) is rendered unchanged.
 */
export function Pre({ children }: { children?: ReactNode }) {
  if (!isValidElement<CodeElementProps>(children)) {
    return <pre>{children}</pre>;
  }
  const block = readFence(children.props);
  if (block.language === "mermaid") return <MermaidDiagram chart={block.code} />;
  return <CodeBlockView {...block} />;
}

/**
 * Tabbed code blocks. Every child must be a fenced code block whose fence
 * meta is the tab label (```rust Anchor); anything else throws, since an
 * unlabeled tab cannot be rendered.
 */
export function CodeGroup({ children }: { children?: ReactNode }) {
  const blocks = Children.toArray(children)
    .filter((child) => !(typeof child === "string" && child.trim() === ""))
    .map((child) => {
      const pre = isValidElement<{ children?: ReactNode }>(child) ? child : null;
      const code =
        pre && isValidElement<CodeElementProps>(pre.props.children) ? pre.props.children : null;
      if (!code) {
        throw new Error(
          "<CodeGroup> children must be fenced code blocks. Remove other elements from the group."
        );
      }
      const block = readFence(code.props);
      if (!block.meta.filename) {
        throw new Error(
          "A code block inside <CodeGroup> has no tab label. Add it after the language, e.g. ```rust Anchor."
        );
      }
      return block;
    });

  return <CodeGroupView blocks={blocks} />;
}
