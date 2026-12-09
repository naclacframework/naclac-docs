"use client";

import { Children, type ComponentProps } from "react";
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
import type { FenceMeta } from "./fence-meta";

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
  const filtered = Children.toArray(children).filter(
    (child) => !(typeof child === "string" && child.trim() === "")
  );
  return <MintlifySteps {...props}>{filtered as ComponentProps<typeof MintlifySteps>["children"]}</MintlifySteps>;
}

/** Section heading with a hover-revealed link to itself — ids come from
 * rehype-slug, already wired into the MDX pipeline. */
function makeHeading(Tag: "h2" | "h3") {
  return function Heading({
    id,
    children,
    ...props
  }: ComponentProps<"h2">) {
    const label = Children.toArray(children)
      .map((child) => (typeof child === "string" ? child : ""))
      .join("");

    return (
      <Tag id={id} className="group scroll-mt-24 flex whitespace-pre-wrap" {...props}>
        {id && <a href={`#${id}`} className="anchor-link" aria-label={`Navigate to header: ${label}`} />}
        <span>{children}</span>
      </Tag>
    );
  };
}

export const H2 = makeHeading("h2");
export const H3 = makeHeading("h3");

export type CodeBlockData = {
  language: string;
  code: string;
  meta: FenceMeta;
};

export function CodeBlockView({ language, code, meta }: CodeBlockData) {
  return (
    <CodeBlockScroll>
      <CodeBlock language={language} {...meta}>
        {code}
      </CodeBlock>
    </CodeBlockScroll>
  );
}

export function CodeGroupView({ blocks }: { blocks: CodeBlockData[] }) {
  return (
    <MintlifyCodeGroup>
      {blocks.map((block) => (
        <CodeBlock key={block.meta.filename} language={block.language} {...block.meta}>
          {block.code}
        </CodeBlock>
      ))}
    </MintlifyCodeGroup>
  );
}

