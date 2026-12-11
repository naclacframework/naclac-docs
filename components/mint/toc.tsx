// "On this page" panel for the `mint` theme: a sticky right column listing
// the page's h2/h3 headings as a nested list, highlighting the section
// currently in view.
"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Heading = { id: string; text: string; level: 2 | 3 };
type TocNode = Heading & { children: Heading[] };

const HEADING_SELECTOR = "#content h2[id], #content h3[id]";
const ACTIVE_OFFSET_PX = 120;

function headingText(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("a, button, [aria-hidden='true']").forEach((node) => node.remove());
  return clone.textContent?.trim() ?? "";
}

function readHeadings(): Heading[] {
  return Array.from(document.querySelectorAll<HTMLHeadingElement>(HEADING_SELECTOR)).map(
    (el): Heading => ({
      id: el.id,
      text: headingText(el),
      level: el.tagName === "H2" ? 2 : 3,
    })
  );
}

function nest(headings: Heading[]): TocNode[] {
  const roots: TocNode[] = [];
  for (const h of headings) {
    const parent = roots.at(-1);
    if (h.level === 3 && parent) {
      parent.children.push(h);
    } else {
      roots.push({ ...h, children: [] });
    }
  }
  return roots;
}

function scrollToHeading(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const header = document.getElementById("navbar");
  const offset = (header?.getBoundingClientRect().height ?? 0) + 24;
  window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: "smooth" });
  window.history.pushState(null, "", `#${id}`);
}

function TocLink({
  heading,
  active,
  onSelect,
  topLevel,
}: {
  heading: Heading;
  active: boolean;
  onSelect: (id: string) => void;
  topLevel: boolean;
}) {
  return (
    <a
      data-layout-item="toc-item-link"
      href={`#${heading.id}`}
      aria-current={active ? "location" : undefined}
      data-active={active ? "true" : undefined}
      onClick={(e) => {
        e.preventDefault();
        onSelect(heading.id);
        scrollToHeading(heading.id);
      }}
      className={
        active
          ? "text-primary dark:text-primary-light" +
            (topLevel ? " [text-shadow:-0.15px_0_0_currentColor,0.15px_0_0_currentColor]" : "")
          : undefined
      }
    >
      {heading.text}
    </a>
  );
}

export function MintToc() {
  const pathname = usePathname();
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    setHeadings(readHeadings());
    setActiveId(null);
  }, [pathname]);

  useEffect(() => {
    if (headings.length === 0) return;

    const update = () => {
      const elements = Array.from(document.querySelectorAll<HTMLHeadingElement>(HEADING_SELECTOR));
      if (elements.length === 0) return;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        setActiveId(elements[elements.length - 1].id);
        return;
      }
      let current = elements[0].id;
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= ACTIVE_OFFSET_PX) current = el.id;
        else break;
      }
      setActiveId(current);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [headings]);

  if (headings.length === 0) return null;

  const tree = nest(headings);
  const hasNested = tree.some((node) => node.children.length > 0);

  return (
    <div
      id="content-side-layout"
      className="hidden xl:flex self-start sticky xl:flex-col max-w-[28rem] z-21 h-[calc(100vh-6.5rem-var(--topbar-tabs-height,0rem))] top-[calc(6.5rem+var(--topbar-tabs-height,0rem))]"
    >
      <div id="table-of-contents-layout" className="z-10 hidden xl:flex box-border max-h-full pl-10 w-[19rem]">
        <div
          id="table-of-contents"
          data-layout-item="toc-content"
          className="min-w-0 text-gray-600 text-sm leading-6 w-[16.5rem] -mt-10"
        >
          <div className="size-full overflow-y-auto pt-10 pb-4 base-ui-disable-scrollbar">
            <div className="min-w-0 w-full space-y-2">
              <nav aria-labelledby="toc-title">
                <h2 id="toc-title" data-layout-item="toc-title" className="m-0 font-medium text-gray-700 dark:text-gray-300">
                  <button
                    type="button"
                    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    className="flex items-center space-x-2 cursor-pointer hover:text-gray-900 dark:hover:text-gray-100"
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
                      className="size-3"
                    >
                      <path d="M2.75 9H8.25" />
                      <path d="M2.75 3.75H15.25" />
                      <path d="M2.75 14.25H15.25" />
                    </svg>
                    <span>On this page</span>
                  </button>
                </h2>
                <ul id="table-of-contents-content" className="toc" data-layout-item="toc-list">
                  {tree.map((node) => (
                    <li key={node.id} className="toc-item" data-layout-item="toc-item" data-depth="0">
                      <span className={"block [&>a]:block [&>a]:py-1 [&>a]:break-words dark:[&>a:not([data-active])]:text-gray-400 " + (hasNested ? "[&>a]:font-medium" : "")}>
                        <TocLink
                          heading={node}
                          active={node.id === activeId || node.children.some((child) => child.id === activeId)}
                          onSelect={setActiveId}
                          topLevel
                        />
                      </span>
                      {node.children.length > 0 && (
                        <ul data-layout-item="toc-list">
                          {node.children.map((child) => (
                            <li key={child.id} className="toc-item" data-layout-item="toc-item" data-depth="1">
                              <span className="flex [&>a]:flex [&>a]:items-start [&>a]:py-1 [&>a]:pl-4 [&>a]:whitespace-pre-wrap [&>a:not([data-active])]:text-gray-500 dark:[&>a:not([data-active])]:text-gray-400">
                                <TocLink heading={child} active={child.id === activeId} onSelect={setActiveId} topLevel={false} />
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
