"use client";

import {
  Children,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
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
import type { FenceMeta } from "./fence-meta";

export { Accordion, Card, Columns, Note, Tabs, Tip, Warning, Info };

export const Check = Tip;

export function CardGroup({ className, ...props }: ComponentProps<typeof Columns>) {
  return (
    <Columns
      {...props}
      className={
        "card-group gap-y-0 sm:grid-cols-[repeat(var(--cols),minmax(0,1fr))]!" + (className ? ` ${className}` : "")
      }
    />
  );
}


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

type ScrollThumb = { left: number; width: number };

/**
 * Horizontally scrollable table for the `mint` theme. The native scrollbar
 * is hidden so it adds no height; a thin overlay bar with a draggable thumb
 * appears while hovering or scrolling a table wider than its container.
 */
export function MintTable({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startScroll: number } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [thumb, setThumb] = useState<ScrollThumb | null>(null);
  const [scrolling, setScrolling] = useState(false);

  const update = useCallback(() => {
    const el = viewport.current;
    if (!el) return;
    if (el.scrollWidth <= el.clientWidth + 1) {
      setThumb(null);
      return;
    }
    setThumb({
      left: (el.scrollLeft / el.scrollWidth) * 100,
      width: (el.clientWidth / el.scrollWidth) * 100,
    });
  }, []);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onScroll = () => {
      update();
      setScrolling(true);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setScrolling(false), 900);
    };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", onScroll);
      observer.disconnect();
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [update]);

  function onThumbDown(event: ReactPointerEvent<HTMLDivElement>) {
    const el = viewport.current;
    if (!el) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startScroll: el.scrollLeft };
  }

  function onThumbMove(event: ReactPointerEvent<HTMLDivElement>) {
    const el = viewport.current;
    const trackEl = track.current;
    if (!drag.current || !el || !trackEl) return;
    const trackWidth = trackEl.getBoundingClientRect().width;
    el.scrollLeft = drag.current.startScroll + ((event.clientX - drag.current.startX) / trackWidth) * el.scrollWidth;
  }

  return (
    <div className="mint-table group/table">
      <div ref={viewport}>{children}</div>
      {thumb && (
        <div
          ref={track}
          aria-hidden="true"
          className={
            "mint-table-track absolute bottom-1 left-4 right-4 h-1 rounded-full bg-neutral-50 dark:bg-neutral-800 transition-opacity group-hover/table:opacity-100 " +
            (scrolling ? "opacity-100" : "opacity-0")
          }
        >
          <div
            onPointerDown={onThumbDown}
            onPointerMove={onThumbMove}
            onPointerUp={() => (drag.current = null)}
            className="absolute inset-y-0 cursor-grab rounded-full bg-neutral-300 hover:bg-neutral-400 active:cursor-grabbing dark:bg-neutral-600 dark:hover:bg-neutral-500"
            style={{ left: `${thumb.left}%`, width: `${thumb.width}%` }}
          />
        </div>
      )}
    </div>
  );
}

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

