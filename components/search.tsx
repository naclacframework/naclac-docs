// Search dialog opened from the navbar or with Ctrl/Cmd+K. Results come from
// /search-index.json (page titles, headings and body text) and link to the
// matching heading. The `mint` variant follows the hosted Mintlify dialog; the
// default variant is the compact list used by the other themes.
"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FlatPage } from "@/content/nav";
import type { SearchIndexEntry } from "@/content/search-index";
import { queryTerms, searchIndex, type SearchHit } from "./search-engine";

const RESULT_LIMIT = 10;
const INDEX_URL = "/search-index.json";

let indexRequest: Promise<SearchIndexEntry[]> | null = null;

function loadSearchIndex(): Promise<SearchIndexEntry[]> {
  if (indexRequest === null) {
    indexRequest = fetch(INDEX_URL)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Could not load ${INDEX_URL} (HTTP ${response.status}). Rebuild the docs so the search index is generated.`);
        }
        return response.json() as Promise<SearchIndexEntry[]>;
      })
      .catch((error: unknown) => {
        indexRequest = null;
        throw error;
      });
  }
  return indexRequest;
}

function pageHit(page: FlatPage): SearchHit {
  return {
    key: page.id,
    kind: "page",
    title: page.title,
    crumbs: [page.tab, page.group],
    href: page.id === "index" ? "/" : `/${page.slug.join("/")}`,
    score: 0,
  };
}

function Highlight({ text, terms }: { text: string; terms: string[] }): ReactNode {
  if (terms.length === 0) return text;
  const pattern = new RegExp(`(${terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text.split(pattern).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i}>
        <b>{part}</b>
      </mark>
    ) : (
      part
    )
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-4 px-1.5 py-0.5 text-[10px] font-semibold font-mono rounded-md border border-gray-200/80 dark:border-white/10 bg-white dark:bg-white/5 text-gray-500 dark:text-gray-400 shadow-xs">
      {children}
    </kbd>
  );
}

function SvgIcon({ children, className, strokeWidth = 1.5 }: { children: ReactNode; className: string; strokeWidth?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

function KeyIcon({ d }: { d: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" className="size-3.5">
      <path d={d} />
    </svg>
  );
}

const KEY_UP =
  "M13.25 2H4.75C3.233 2 2 3.233 2 4.75V13.25C2 14.767 3.233 16 4.75 16H13.25C14.767 16 16 14.767 16 13.25V4.75C16 3.233 14.767 2 13.25 2ZM12.03 8.78C11.884 8.926 11.692 9 11.5 9C11.308 9 11.116 8.927 10.97 8.78L9.75 7.56V12.249C9.75 12.663 9.414 12.999 9 12.999C8.586 12.999 8.25 12.663 8.25 12.249V7.561L7.03 8.781C6.737 9.074 6.262 9.074 5.969 8.781C5.676 8.488 5.676 8.013 5.969 7.72L8.469 5.22C8.762 4.927 9.237 4.927 9.53 5.22L12.03 7.72C12.323 8.013 12.323 8.488 12.03 8.781V8.78Z";
const KEY_DOWN =
  "M13.25 2H4.75C3.233 2 2 3.233 2 4.75V13.25C2 14.767 3.233 16 4.75 16H13.25C14.767 16 16 14.767 16 13.25V4.75C16 3.233 14.767 2 13.25 2ZM12.03 10.28L9.53 12.78C9.384 12.926 9.192 13 9 13C8.808 13 8.616 12.927 8.47 12.78L5.97 10.28C5.677 9.987 5.677 9.512 5.97 9.219C6.263 8.926 6.738 8.926 7.031 9.219L8.251 10.439V5.75C8.251 5.336 8.587 5 9.001 5C9.415 5 9.751 5.336 9.751 5.75V10.439L10.971 9.219C11.264 8.926 11.739 8.926 12.032 9.219C12.325 9.512 12.325 9.987 12.032 10.28H12.03Z";
const KEY_RETURN =
  "M14.25 2H3.75C2.233 2 1 3.233 1 4.75V13.25C1 14.767 2.233 16 3.75 16H14.25C15.767 16 17 14.767 17 13.25V4.75C17 3.233 15.767 2 14.25 2ZM14 9.25C14 10.215 13.215 11 12.25 11H6.561L7.281 11.72C7.574 12.013 7.574 12.488 7.281 12.781C7.135 12.927 6.943 13.001 6.751 13.001C6.559 13.001 6.367 12.928 6.221 12.781L4.221 10.781C3.928 10.488 3.928 10.013 4.221 9.72L6.221 7.72C6.514 7.427 6.989 7.427 7.282 7.72C7.575 8.013 7.575 8.488 7.282 8.781L6.562 9.501H12.251C12.389 9.501 12.501 9.389 12.501 9.251V7.251C12.501 7.113 12.389 7.001 12.251 7.001H10.751C10.337 7.001 10.001 6.665 10.001 6.251C10.001 5.837 10.337 5.501 10.751 5.501H12.251C13.216 5.501 14.001 6.286 14.001 7.251V9.251L14 9.25Z";
const KEY_ESC =
  "M14.209 1.99902C15.8658 1.99902 17.209 3.34217 17.209 4.99902V13.001C17.209 14.6578 15.8658 16.001 14.209 16.001H3.79199C2.13514 16.001 0.791992 14.6578 0.791992 13.001V4.99902C0.791992 3.34217 2.13514 1.99902 3.79199 1.99902H14.209ZM8.88867 6.375C8.54334 6.375 8.24419 6.43531 7.99219 6.55664C7.7402 6.67797 7.54429 6.85121 7.4043 7.0752C7.26911 7.29438 7.20124 7.55317 7.20117 7.85156C7.20117 8.2529 7.32059 8.59402 7.55859 8.87402C7.80124 9.14929 8.13933 9.33875 8.57324 9.44141L9.0918 9.55957C9.25966 9.59692 9.39012 9.67007 9.4834 9.77734C9.57662 9.88464 9.62305 10.0129 9.62305 10.1621C9.62302 10.3347 9.56054 10.4704 9.43457 10.5684C9.31332 10.6663 9.14291 10.7148 8.92383 10.7148C8.69516 10.7148 8.51229 10.6664 8.37695 10.5684C8.24642 10.4658 8.18171 10.3278 8.18164 10.1553H7.13184C7.13188 10.4538 7.20407 10.7124 7.34863 10.9316C7.4933 11.151 7.69884 11.322 7.96484 11.4434C8.23072 11.5645 8.54326 11.625 8.90234 11.625C9.26161 11.625 9.5717 11.5615 9.83301 11.4355C10.0989 11.3096 10.3046 11.1328 10.4492 10.9043C10.5985 10.6757 10.6738 10.4118 10.6738 10.1133C10.6738 9.69795 10.5566 9.35682 10.3232 9.09082C10.0899 8.82025 9.74651 8.63389 9.29395 8.53125L8.74805 8.40527C8.58951 8.36792 8.46557 8.29792 8.37695 8.19531C8.29297 8.08798 8.25098 7.95889 8.25098 7.80957C8.25107 7.64182 8.30492 7.51339 8.41211 7.4248C8.51938 7.33153 8.67354 7.28521 8.87402 7.28516C9.08857 7.28516 9.25226 7.33157 9.36426 7.4248C9.48082 7.51806 9.53896 7.64644 9.53906 7.80957H10.5898C10.5897 7.37111 10.4349 7.02318 10.127 6.7666C9.82371 6.50557 9.41095 6.37504 8.88867 6.375ZM12.7773 6.375C12.4368 6.37504 12.1384 6.44067 11.8818 6.57129C11.6252 6.69726 11.424 6.87395 11.2793 7.10254C11.1393 7.33121 11.0693 7.60237 11.0693 7.91504V10.085C11.0693 10.393 11.1393 10.6641 11.2793 10.8975C11.4239 11.126 11.6253 11.3049 11.8818 11.4355C12.1384 11.5615 12.4368 11.625 12.7773 11.625C13.1227 11.625 13.4218 11.5615 13.6738 11.4355C13.9302 11.305 14.1286 11.1259 14.2686 10.8975C14.4132 10.6641 14.4854 10.393 14.4854 10.085H13.4355C13.4355 10.2855 13.3773 10.4417 13.2607 10.5537C13.1487 10.661 12.9873 10.7148 12.7773 10.7148C12.5675 10.7148 12.4047 10.6609 12.2881 10.5537C12.1761 10.4417 12.1201 10.2856 12.1201 10.085V7.91504C12.1201 7.70971 12.1761 7.55362 12.2881 7.44629C12.4047 7.33906 12.5675 7.28521 12.7773 7.28516C12.9873 7.28516 13.1487 7.33896 13.2607 7.44629C13.3773 7.55362 13.4355 7.70981 13.4355 7.91504H14.4854C14.4854 7.60237 14.4132 7.33121 14.2686 7.10254C14.1286 6.87413 13.9302 6.69721 13.6738 6.57129C13.4218 6.44062 13.1227 6.375 12.7773 6.375ZM3.51562 11.5547H6.66504V10.6592H4.54395V9.38477H6.41992V8.48926H4.54395V7.34082H6.66504V6.44531H3.51562V11.5547Z";

const SEARCH_ICON_PATHS = (
  <>
    <path d="M15.25 15.25L11.285 11.285" />
    <path d="M7.75 12.75C10.5114 12.75 12.75 10.5114 12.75 7.75C12.75 4.98858 10.5114 2.75 7.75 2.75C4.98858 2.75 2.75 4.98858 2.75 7.75C2.75 10.5114 4.98858 12.75 7.75 12.75Z" />
  </>
);

function HitIcon({ kind }: { kind: SearchHit["kind"] }) {
  return (
    <SvgIcon className="text-gray-500 dark:text-gray-400 h-4 w-4 shrink-0">
      {kind === "section" ? (
        <>
          <path d="M3.75 6.25H15.25" />
          <path d="M2.75 11.75H14.25" />
          <path d="M7.633 2.75L5.289 15.25" />
          <path d="M12.711 2.75L10.367 15.25" />
        </>
      ) : (
        <>
          <path d="M5.75 6.75H7.75" />
          <path d="M5.75 9.75H12.25" />
          <path d="M5.75 12.75H12.25" />
          <path d="M2.75 14.25V3.75C2.75 2.645 3.645 1.75 4.75 1.75H10.336C10.601 1.75 10.856 1.855 11.043 2.043L14.957 5.957C15.145 6.145 15.25 6.399 15.25 6.664V14.25C15.25 15.355 14.355 16.25 13.25 16.25H4.75C3.645 16.25 2.75 15.355 2.75 14.25Z" />
          <path d="M15.16 6.24999H11.75C11.198 6.24999 10.75 5.80199 10.75 5.24999V1.85199" />
        </>
      )}
    </SvgIcon>
  );
}

export function Search({
  pages,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
  variant = "default",
}: {
  pages: FlatPage[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  variant?: "default" | "mint";
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (val: boolean) => {
    if (isControlled) {
      onOpenChange?.(val);
    } else {
      setInternalOpen(val);
    }
  };

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [index, setIndex] = useState<SearchIndexEntry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || index !== null) return;
    loadSearchIndex().then(
      (loaded) => {
        setIndex(loaded);
        setLoadError(null);
      },
      (error: unknown) => {
        console.error(error);
        setLoadError(error instanceof Error ? error.message : String(error));
      }
    );
  }, [open, index]);

  const terms = useMemo(() => queryTerms(query), [query]);

  const results = useMemo((): SearchHit[] => {
    if (terms.length === 0) return variant === "mint" ? [] : pages.slice(0, 8).map(pageHit);
    if (index === null) return [];
    return searchIndex(index, query, RESULT_LIMIT);
  }, [terms, index, query, pages, variant]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    listRef.current?.querySelector("[data-highlighted]")?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, results]);

  function go(hit: SearchHit) {
    setOpen(false);
    router.push(hit.href);
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[activeIndex];
      if (target) go(target);
    }
  }

  const trigger = !hideTrigger && (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Search documentation"
      className="group/search flex items-center justify-between text-sm leading-6 border border-gray-950/10 dark:border-white/10 text-gray-400 dark:text-gray-500 hover:text-gray-500 hover:dark:text-gray-400 bg-gray-950/[0.03] dark:bg-white/[0.03] hover:bg-gray-950/5 hover:dark:bg-white/5 h-8 2xl:w-60 min-w-8 w-8 2xl:px-2.5 rounded-full transition-colors relative"
    >
      <div className="flex items-center gap-2">
        <SvgIcon strokeWidth={1.5} className="size-4 min-w-4 flex-none text-gray-700 group-hover/search:text-gray-800 dark:text-gray-400 dark:group-hover/search:text-gray-200 transition-colors">
          {SEARCH_ICON_PATHS}
        </SvgIcon>
        <div className="truncate min-w-0 hidden 2xl:block">Search...</div>
      </div>
      <span className="flex-none text-xs font-semibold bg-white dark:bg-background-dark px-1.5 py-0.5 rounded-full text-gray-600 dark:text-gray-400 hidden 2xl:inline-flex">
        Ctrl K
      </span>
    </button>
  );

  if (variant === "mint") {
    const hasQuery = terms.length > 0;
    const noResults = hasQuery && loadError === null && index !== null && results.length === 0;
    return (
      <>
        {trigger}
        {mounted &&
          open &&
          createPortal(
            <>
              <div className="fixed inset-0 z-40 bg-black/40 animate-fade-in" aria-hidden="true" />
              <div
                className="fixed inset-0 z-40 overflow-y-auto p-4 sm:p-6 md:p-12"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setOpen(false);
                }}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Search documentation"
                  className="animate-mint-pop mx-auto mt-1.5 flex max-w-[640px] flex-col overflow-hidden rounded-[20px] bg-background-light dark:bg-background-dark ring-1 ring-gray-950/[0.06] dark:ring-white/[0.06] shadow-[0_57px_34px_0_rgba(0,0,0,0.01),0_25px_25px_0_rgba(0,0,0,0.02),0_6px_14px_0_rgba(0,0,0,0.02)]"
                >
                  <div className="pt-1.5 px-1.5 relative z-10 h-14">
                    <div className="relative h-full flex items-center pt-1.5 pr-2 pb-1.5 pl-1.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-background-light dark:bg-background-dark">
                      <SvgIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-500 dark:text-gray-400">
                        {SEARCH_ICON_PATHS}
                      </SvgIcon>
                      <input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={onInputKeyDown}
                        role="combobox"
                        aria-expanded={results.length > 0}
                        aria-controls="search-results"
                        placeholder="Search..."
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck="false"
                        enterKeyHint="search"
                        id="search-input"
                        className="flex-1 min-w-0 h-full pl-[30px] bg-transparent border-0 outline-hidden outline-0 focus:ring-0 text-base font-medium leading-6 tracking-[-0.2px] text-gray-950 dark:text-white caret-gray-950 dark:caret-white placeholder:select-none placeholder:text-gray-400 dark:placeholder:text-gray-700"
                      />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="max-h-[calc(100vh-10rem)] overflow-y-auto base-ui-disable-scrollbar" ref={listRef}>
                      {loadError !== null && (
                        <p className="flex h-76 items-center justify-center px-4 py-6 text-center text-sm text-gray-900 dark:text-gray-200">
                          <span className="max-w-96">{loadError}</span>
                        </p>
                      )}
                      {noResults && (
                        <p className="flex h-76 items-center justify-center px-4 py-6 text-center text-sm text-gray-900 dark:text-gray-200">
                          <span className="max-w-96 truncate">No results for “{query.trim()}”</span>
                        </p>
                      )}
                      <div id="search-results" role="listbox" className="px-1.5 pt-1.5 select-none">
                        {results.map((hit, i) => (
                          <Link
                            key={hit.key}
                            href={hit.href}
                            role="option"
                            aria-selected={i === activeIndex}
                            data-highlighted={i === activeIndex ? "" : undefined}
                            onClick={() => setOpen(false)}
                            onMouseMove={() => setActiveIndex(i)}
                            className="flex items-start gap-2 px-2 py-1.5 rounded-[14px] cursor-pointer outline-hidden last:mb-2 data-highlighted:bg-black/[0.03] dark:data-highlighted:bg-white/5"
                          >
                            <span className="flex h-5 items-center shrink-0">
                              <HitIcon kind={hit.kind} />
                            </span>
                            <div className="flex min-w-0 flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="truncate text-sm font-medium leading-5 tracking-[-0.1px] text-gray-950 dark:text-white [&_mark]:bg-transparent [&_mark]:text-primary dark:[&_mark]:text-primary-light [&_b]:font-medium">
                                  <Highlight text={hit.title} terms={terms} />
                                </span>
                              </div>
                              <span className="flex items-center gap-1 min-w-0 text-xs font-normal leading-4 text-gray-500 dark:text-gray-400 [&_mark]:bg-transparent [&_mark]:text-primary dark:[&_mark]:text-primary-light [&_b]:font-normal">
                                {hit.crumbs.map((crumb, crumbIndex) => (
                                  <span key={crumbIndex} className="flex items-center gap-1 min-w-0">
                                    {crumbIndex > 0 && (
                                      <SvgIcon strokeWidth={2} className="size-2.5 shrink-0">
                                        <path d="M7.5 2.75L11.75 9L7.5 15.25" />
                                      </SvgIcon>
                                    )}
                                    <span className="truncate">
                                      <Highlight text={crumb} terms={terms} />
                                    </span>
                                  </span>
                                ))}
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                  {results.length > 0 && (
                    <div className="hidden sm:flex items-center justify-between mx-1.5 mb-1.5 pt-2.5 pr-2 pb-1.5 pl-1.5 border-t border-gray-200 dark:border-white/10 text-xs font-medium leading-4 text-gray-500 dark:text-gray-400 select-none">
                      <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1.5">
                          <span className="flex items-center">
                            <KeyIcon d={KEY_UP} />
                            <KeyIcon d={KEY_DOWN} />
                          </span>
                          Select
                        </span>
                        <span className="flex items-center gap-1.5">
                          <KeyIcon d={KEY_RETURN} />
                          Open
                        </span>
                      </div>
                      <span className="flex items-center gap-1.5">
                        <KeyIcon d={KEY_ESC} />
                        Close
                      </span>
                    </div>
                  )}
                  <p role="status" className="sr-only">
                    {hasQuery && index !== null ? `Results: ${results.length}` : ""}
                  </p>
                </div>
              </div>
            </>,
            document.body
          )}
      </>
    );
  }

  return (
    <>
      {trigger}

      {mounted && open && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 dark:bg-black/75 backdrop-blur-xs p-3 pt-6 sm:pt-20 animate-fade-in"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search documentation"
            className="w-full max-w-[620px] overflow-hidden rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-[rgb(var(--background-dark))] shadow-2xl ring-1 ring-black/5 dark:ring-white/5 flex flex-col animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-2 sm:p-2.5 relative z-10 border-b border-gray-100 dark:border-white/5">
              <div className="relative h-12 flex items-center px-3.5 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.04] transition-all focus-within:border-gray-400/80 dark:focus-within:border-white/20 focus-within:bg-white dark:focus-within:bg-white/[0.08]">
                <SvgIcon strokeWidth={1.75} className="size-4 shrink-0 text-gray-400 dark:text-gray-500 mr-3">
                  {SEARCH_ICON_PATHS}
                </SvgIcon>
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onInputKeyDown}
                  placeholder="Search..."
                  autoComplete="off"
                  spellCheck="false"
                  className="flex-1 min-w-0 h-full bg-transparent border-none p-0 text-sm sm:text-base font-normal text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none! focus:outline-none! focus-visible:outline-none! focus:ring-0! ring-0! shadow-none!"
                  style={{ outline: "none", boxShadow: "none" }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="mr-2 p-1 rounded-md text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 transition-colors"
                    aria-label="Clear query"
                  >
                    <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex items-center text-[11px] font-medium px-2 py-1 rounded-lg border border-gray-200/80 dark:border-white/10 bg-white dark:bg-white/5 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer select-none"
                  aria-label="Close search"
                >
                  Esc
                </button>
              </div>
            </div>

            <div ref={listRef} className="scrollbar-common p-2 max-h-[calc(100vh-14rem)] sm:max-h-96 overflow-y-auto">
              {loadError !== null ? (
                <p className="py-12 px-4 text-center text-sm text-gray-900 dark:text-gray-200">{loadError}</p>
              ) : results.length > 0 ? (
                <ul className="space-y-1">
                  {results.map((hit, i) => (
                    <li key={hit.key}>
                      <button
                        type="button"
                        onClick={() => go(hit)}
                        onMouseEnter={() => setActiveIndex(i)}
                        data-highlighted={i === activeIndex ? "" : undefined}
                        className={
                          "group flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left rounded-xl transition-all duration-150 " +
                          (i === activeIndex
                            ? "bg-gray-100/90 dark:bg-white/10 text-gray-900 dark:text-white"
                            : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5")
                        }
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={
                              "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors " +
                              (i === activeIndex
                                ? "border-primary/30 bg-primary/10 text-primary dark:text-primary-light"
                                : "border-gray-200/60 dark:border-white/10 bg-gray-50 dark:bg-white/5 text-gray-400 dark:text-gray-500 group-hover:text-gray-600 dark:group-hover:text-gray-300")
                            }
                          >
                            <HitIcon kind={hit.kind} />
                          </div>
                          <div className="flex min-w-0 flex-col">
                            <span className="text-sm font-medium tracking-tight truncate [&_mark]:bg-transparent [&_mark]:text-primary dark:[&_mark]:text-primary-light">
                              <Highlight text={hit.title} terms={terms} />
                            </span>
                            <span className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1.5 mt-0.5 truncate [&_mark]:bg-transparent [&_mark]:text-primary dark:[&_mark]:text-primary-light">
                              {hit.crumbs.map((crumb, crumbIndex) => (
                                <span key={crumbIndex} className="flex items-center gap-1.5 min-w-0">
                                  {crumbIndex > 0 && <span className="text-gray-300 dark:text-gray-700">/</span>}
                                  <span className="truncate">
                                    <Highlight text={crumb} terms={terms} />
                                  </span>
                                </span>
                              ))}
                            </span>
                          </div>
                        </div>
                        <svg
                          viewBox="0 0 24 24"
                          width="14"
                          height="14"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={
                            "shrink-0 transition-transform " +
                            (i === activeIndex
                              ? "opacity-100 translate-x-0 text-primary dark:text-primary-light"
                              : "opacity-0 -translate-x-1 text-gray-400")
                          }
                        >
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : index === null ? null : (
                <div className="flex flex-col items-center justify-center gap-2 py-12 px-4 text-center">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-500 mb-1">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <circle cx="11" cy="11" r="7" />
                      <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-200">No results found</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xs">
                    We couldn&apos;t find any documentation matching &ldquo;<span className="text-gray-700 dark:text-gray-300 font-medium">{query}</span>&rdquo;
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 dark:border-white/5 px-4 py-2.5 text-xs text-gray-500 dark:text-gray-400 bg-gray-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <Kbd>↑</Kbd><Kbd>↓</Kbd> Navigate
                </span>
                <span className="flex items-center gap-1.5">
                  <Kbd>↵</Kbd> Select
                </span>
                <span className="flex items-center gap-1.5">
                  <Kbd>Esc</Kbd> Close
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-1 text-[11px] text-gray-400 dark:text-gray-500">
                <span>{results.length} {results.length === 1 ? "result" : "results"}</span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
