// File: website/docs/components/mobile-nav.tsx
// Purpose: Mobile navigation interfaces for the documentation site, providing
// the slide-over sidebar drawer for page hierarchy and the header dropdown menu.

"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { AnchorItem, DocsTheme, NavTab } from "@/content/nav";
import {
  applyTheme,
  readStoredTheme,
  THEME_ICONS,
  THEME_STORAGE_KEY,
  themeIcons,
  type ThemePreference,
} from "./theme-toggle";

const THEME_OPTIONS: ThemePreference[] = ["system", "light", "dark"];
import { PagePills } from "./page-pills";
import { VariantList } from "./variant-switcher";
import type { Switcher } from "@/content/nav";

const MINT_SWITCH_ICONS = themeIcons("size-3.5");

export function MobileNavbarMenu({
  open,
  onClose,
  tabs,
  currentTab,
  githubUrl,
  stars,
  links = [],
  switcher = null,
}: {
  open: boolean;
  onClose: () => void;
  tabs: NavTab[];
  currentTab: string;
  githubUrl?: string;
  stars?: number | null;
  links?: Array<{ label: string; href: string }>;
  switcher?: Switcher | null;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 lg:hidden pointer-events-auto">
      <div
        className="fixed inset-0 bg-black/20 touch-none"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="fixed right-4 top-14 z-50 w-72 origin-top-right rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[rgb(var(--background-dark))] p-4 shadow-2xl animate-fade-in-up overscroll-contain touch-pan-y">
        <div className="flex items-center justify-between pb-3">
          <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">
            {currentTab}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex size-7 items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/20 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-3.5"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        <div className="flex flex-col gap-1 py-1">
          {tabs.map((tab) => {
            const firstPage = tab.groups[0]?.pages[0];
            const active = tab.tab === currentTab;
            return (
              <Link
                key={tab.tab}
                href={firstPage ? `/${firstPage.slug.join("/")}` : "/"}
                onClick={onClose}
                className={
                  "flex items-center justify-between py-2 text-base font-medium transition-colors " +
                  (active
                    ? "text-primary dark:text-primary-light font-semibold"
                    : "text-gray-700 dark:text-gray-300 hover:text-gray-950 dark:hover:text-white")
                }
              >
                <span>{tab.tab}</span>
              </Link>
            );
          })}
        </div>

        {switcher && <VariantList switcher={switcher} onNavigate={onClose} />}

        {links.length > 0 && (
          <div className="mt-2 pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-col gap-1">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="py-1 text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary dark:hover:text-primary-light transition-colors"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}

        {githubUrl && (
          <div className="mt-2 pt-3 border-t border-gray-100 dark:border-gray-800">
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="flex items-center justify-between py-1 text-base font-medium text-gray-700 dark:text-gray-300 hover:text-primary dark:hover:text-primary-light transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="shrink-0">
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.25.8-.57v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2.9-.3 2-.4 3-.4s2.1.1 3 .4c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.65 18.35.5 12 .5z" />
                </svg>
                <span className="truncate">{githubUrl.replace(/^https?:\/\/(www\.)?github\.com\//, "").replace(/\/$/, "")}</span>
              </div>
              {stars !== null && stars !== undefined && (
                <div className="flex items-center gap-1 shrink-0 text-gray-500 dark:text-gray-400">
                  <svg
                    className="size-3.5"
                    aria-hidden="true"
                    style={{
                      maskImage: 'url("https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/regular/star.svg")',
                      WebkitMaskImage: 'url("https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/regular/star.svg")',
                      maskRepeat: 'no-repeat',
                      WebkitMaskRepeat: 'no-repeat',
                      maskPosition: 'center',
                      WebkitMaskPosition: 'center',
                      backgroundColor: 'currentColor',
                    }}
                  />
                  <span className="text-sm">{stars}</span>
                </div>
              )}
            </a>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function MintMobileNavbarMenu({
  open,
  onClose,
  links,
  switcher = null,
}: {
  open: boolean;
  onClose: () => void;
  links: Array<{ label: string; href: string }>;
  switcher?: Switcher | null;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-40 bg-black/40 animate-fade-in" aria-hidden="true" />
      <div
        className="fixed inset-0 z-40 overflow-y-auto lg:hidden"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="animate-mint-pop relative float-right m-2 w-72 p-1 rounded-2xl ring-1 ring-gray-950/[0.06] dark:ring-white/[0.06] bg-background-light dark:bg-background-dark">
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="absolute top-1.5 right-1.5 flex items-center justify-center size-[30px] rounded-xl text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors"
          >
            <span className="sr-only">Close</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
              <path d="M4.75 4.75L13.25 13.25M13.25 4.75L4.75 13.25" />
            </svg>
          </button>
          <nav aria-label="Mobile menu" className="text-sm">
            <ul className="m-0 p-0">
              {links.map((link, index) => (
                <li key={link.href} className="m-0 w-full list-none">
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onClose}
                    className={
                      "flex w-full min-w-0 items-center gap-1.5 truncate whitespace-nowrap rounded-xl bg-transparent px-3 py-2 font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800/50 dark:hover:text-gray-300 " +
                      (index === 0 ? "pr-[30px]" : "")
                    }
                  >
                    <span className="min-w-0 truncate">{link.label}</span>
                  </a>
                </li>
              ))}
            </ul>
            {switcher && <VariantList switcher={switcher} onNavigate={onClose} />}
          </nav>
        </div>
      </div>
    </>,
    document.body
  );
}

export function MobileSidebarDrawer({
  open,
  onClose,
  tabs,
  currentTab,
  tab,
  currentSlugKey,
  siteName,
  logo,
  anchors = [],
  theme,
  iconLibrary = "fontawesome",
  appearanceStrict,
  homeHref,
}: {
  open: boolean;
  onClose: () => void;
  tabs?: NavTab[];
  currentTab?: string;
  tab: NavTab;
  currentSlugKey: string;
  siteName: string;
  logo?: { light?: string; dark?: string };
  anchors?: AnchorItem[];
  theme: DocsTheme;
  iconLibrary?: string;
  appearanceStrict: boolean;
  homeHref: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [themePref, setThemePref] = useState<ThemePreference>("system");
  const [tabDropdownOpen, setTabDropdownOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    setThemePref(readStoredTheme());
  }, []);

  useEffect(() => {
    if (!open) {
      setTabDropdownOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const scrollY = window.scrollY;
    const origBodyOverflow = document.body.style.overflow;
    const origBodyPosition = document.body.style.position;
    const origBodyTop = document.body.style.top;
    const origBodyWidth = document.body.style.width;
    const origHtmlOverflow = document.documentElement.style.overflow;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.documentElement.style.overflow = origHtmlOverflow;
      document.body.style.overflow = origBodyOverflow;
      document.body.style.position = origBodyPosition;
      document.body.style.top = origBodyTop;
      document.body.style.width = origBodyWidth;
      window.scrollTo(0, scrollY);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  function chooseTheme(next: ThemePreference) {
    setThemePref(next);
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    applyTheme(next);
  }

  if (!mounted || !open) return null;

  if (theme === "mint") {
    return createPortal(
      <div className="fixed inset-0 z-50 flex items-stretch justify-start lg:hidden overflow-hidden touch-none">
        <div className="fixed inset-0 bg-black/40 animate-fade-in touch-none" onClick={onClose} aria-hidden="true" />
        <div
          id="mobile-nav"
          role="dialog"
          aria-label="Navigation"
          className="animate-mint-drawer relative z-10 flex h-[100dvh] max-h-[100dvh] w-[85dvw] min-w-[19rem] max-w-[22rem] flex-col overscroll-contain bg-background-light dark:bg-background-dark text-base"
        >
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="absolute top-4 left-full z-10 ml-4 flex h-8 w-8 items-center justify-center rounded-full bg-background-light dark:bg-background-dark text-gray-500 hover:text-gray-600 dark:text-gray-400 dark:hover:text-gray-300 opacity-0 pointer-events-none transition-opacity duration-150 focus-visible:opacity-100 focus-visible:pointer-events-auto"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4.5">
              <path d="M4.75 4.75L13.25 13.25M13.25 4.75L4.75 13.25" />
            </svg>
          </button>
          <div className="scrollbar-common min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 pt-4 pb-12">
            <div className="flex items-center justify-between mb-6">
              <Link href={homeHref} onClick={onClose} className="select-none">
                <span className="sr-only">{siteName} home page</span>
                {logo ? (
                  <>
                    {logo.light && (
                      <img src={logo.light} alt={siteName} className="nav-logo w-auto relative object-contain shrink-0 block dark:hidden max-w-48 h-[26px]" />
                    )}
                    {logo.dark && (
                      <img src={logo.dark} alt={siteName} className="nav-logo w-auto relative object-contain shrink-0 hidden dark:block max-w-48 h-[26px]" />
                    )}
                  </>
                ) : (
                  <span className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-200">{siteName}</span>
                )}
              </Link>
              {!appearanceStrict && (
              <div className="relative flex h-[2.375rem] w-[6.5rem] items-center justify-between rounded-full border border-gray-200/70 p-1 hover:border-gray-200 dark:border-white/[0.07] dark:hover:border-white/10">
                {THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => chooseTheme(opt)}
                    aria-label={`Switch to ${opt} theme`}
                    aria-pressed={themePref === opt}
                    className={
                      "z-10 flex size-[1.875rem] items-center justify-center rounded-full transition-colors duration-200 " +
                      (themePref === opt
                        ? "bg-gray-200/50 text-gray-600 dark:bg-gray-900 dark:text-gray-200"
                        : "text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300")
                    }
                  >
                    {MINT_SWITCH_ICONS[opt]}
                  </button>
                ))}
              </div>
              )}
            </div>

            {tabs && tabs.length > 1 && (
              <div className="relative mb-6 flex flex-col gap-y-2">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={tabDropdownOpen}
                  onClick={() => setTabDropdownOpen((v) => !v)}
                  className="group flex h-10 w-full items-center justify-between gap-1.5 overflow-hidden rounded-[0.85rem] border border-gray-200/70 py-0.5 pl-4 pr-3.5 hover:bg-gray-600/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary dark:border-white/[0.07] dark:hover:bg-gray-200/5 dark:focus-visible:outline-primary-light"
                >
                  <span className="text-base font-normal text-gray-800 dark:text-gray-300">{tab.tab}</span>
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={"size-4 text-gray-400 transition-transform " + (tabDropdownOpen ? "rotate-180" : "")}>
                    <path d="M4 6l4 4 4-4" />
                  </svg>
                </button>
                {tabDropdownOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 right-0 top-[calc(2.5rem+4px)] z-50 max-h-96 overflow-y-auto rounded-2xl border border-gray-200/70 bg-background-light p-1.5 text-gray-950/70 shadow-xl shadow-gray-500/5 dark:border-white/[0.07] dark:bg-background-dark dark:text-white/70 dark:shadow-none"
                  >
                    {tabs.map((t) => {
                      const firstPage = t.groups[0]?.pages[0];
                      const active = t.tab === (currentTab ?? tab.tab);
                      return (
                        <Link
                          key={t.tab}
                          href={firstPage ? `/${firstPage.slug.join("/")}` : "/"}
                          role="menuitem"
                          aria-current={active ? "location" : undefined}
                          onClick={() => {
                            setTabDropdownOpen(false);
                            onClose();
                          }}
                          className={
                            "flex items-center justify-between gap-3 px-2.5 py-2 text-sm font-medium " +
                            (active ? "text-primary dark:text-primary-light" : "text-gray-800 dark:text-gray-300")
                          }
                        >
                          {t.tab}
                          {active && (
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4 shrink-0 text-primary dark:text-primary-light">
                              <path d="M2.75 9.5L6.5 13.25L15.25 4.5" />
                            </svg>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {anchors.length > 0 && (
              <ul className="mb-6 list-none space-y-1">
                {anchors.map((item) => {
                  const iconName = item.icon;
                  const iconUrl =
                    iconLibrary === "lucide"
                      ? `https://d3gk2c5xim1je2.cloudfront.net/lucide/v1.16.0/${iconName}.svg`
                      : `https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/solid/${iconName}.svg`;
                  return (
                    <li key={item.href} className="list-none">
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        className="link nav-anchor pl-4 group flex items-center text-sm leading-6 py-1 gap-3.5 text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
                      >
                        <svg
                          className="size-4 shrink-0 bg-gray-400 dark:bg-gray-500 group-hover:bg-primary dark:group-hover:bg-primary-light transition-colors"
                          aria-hidden="true"
                          style={{
                            maskImage: `url("${iconUrl}")`,
                            WebkitMaskImage: `url("${iconUrl}")`,
                            maskRepeat: "no-repeat",
                            WebkitMaskRepeat: "no-repeat",
                            maskPosition: "center",
                            WebkitMaskPosition: "center",
                            maskSize: "100%",
                          }}
                        />
                        <span>{item.anchor}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}

            <div>
              {tab.groups.map((group, groupIndex) => (
                <div key={group.group} className={groupIndex === 0 ? "" : "mt-6"}>
                  <div className="sidebar-group-header flex items-center gap-2.5 pl-4 mb-3.5 font-semibold text-gray-900 dark:text-gray-200">
                    <h3 className="sidebar-title text-[length:inherit] font-[inherit] leading-[inherit]">
                      <span>{group.group}</span>
                    </h3>
                  </div>
                  <ul className="sidebar-group space-y-px">
                    {group.pages.map((page) => {
                      const activeSlug = currentSlugKey || "index";
                      const active = page.slug.join("/") === activeSlug || page.id === activeSlug;
                      const pageHref = page.id === "index" ? "/" : `/${page.slug.join("/")}`;
                      return (
                        <li key={page.id} className="relative">
                          <Link
                            href={pageHref}
                            onClick={onClose}
                            className={
                              "group flex items-start pr-3 py-1.5 pl-4 gap-x-3 text-left break-words hyphens-auto w-full rounded-xl " +
                              (active
                                ? "bg-primary/10 text-primary [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor] dark:text-primary-light dark:bg-primary-light/10"
                                : "hover:bg-gray-600/5 dark:hover:bg-gray-200/5 text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300")
                            }
                          >
                            <span className="min-w-0 max-w-full break-words hyphens-auto">{page.title}</span>
                            <PagePills page={page} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex lg:hidden overflow-hidden touch-none">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in touch-none"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex h-[100dvh] max-h-[100dvh] w-72 sm:w-80 max-w-[85vw] flex-col border-r border-gray-100 dark:border-white/10 bg-white dark:bg-[rgb(var(--background-dark))] shadow-2xl animate-slide-in-left overflow-hidden overscroll-contain">
        {/* Drawer Header: Logo + Theme Toggle */}
        <div className="flex items-center justify-between shrink-0 touch-none border-b border-gray-100 dark:border-white/10 px-5 py-3">
          <Link
            href={homeHref}
            onClick={onClose}
            className="select-none flex items-center h-7"
          >
            <span className="sr-only">{siteName} home page</span>
            {logo ? (
              <>
                {logo.light && (
                  <img
                    src={logo.light}
                    alt={siteName}
                    className="nav-logo w-auto h-6 object-contain block dark:hidden"
                  />
                )}
                {logo.dark && (
                  <img
                    src={logo.dark}
                    alt={siteName}
                    className="nav-logo w-auto h-6 object-contain hidden dark:block"
                  />
                )}
              </>
            ) : (
              <span className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-200">
                {siteName}
              </span>
            )}
          </Link>
          {!appearanceStrict && (
          <div className="flex items-center border border-gray-200 dark:border-white/10 rounded-full p-0.5 bg-gray-50 dark:bg-white/[0.04]">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => chooseTheme(opt)}
                aria-label={`Switch to ${opt} theme`}
                className={
                  "size-6 flex items-center justify-center rounded-full transition-colors " +
                  (themePref === opt
                    ? "bg-white dark:bg-white/15 text-gray-900 dark:text-white shadow-xs"
                    : "text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300")
                }
              >
                <span className="scale-75 flex items-center justify-center">
                  {THEME_ICONS[opt]}
                </span>
              </button>
            ))}
          </div>
          )}
        </div>

        {/* Tab Dropdown Selector */}
        {tabs && tabs.length > 1 && (
          <div className="relative pt-3 pb-1 shrink-0 px-5">
            <button
              type="button"
              onClick={() => setTabDropdownOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-semibold border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] text-gray-900 dark:text-gray-100 hover:bg-gray-100/50 dark:hover:bg-white/[0.05] transition-colors"
            >
              <span>{tab.tab}</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={
                  "size-4 text-gray-400 transition-transform " +
                  (tabDropdownOpen ? "rotate-180" : "")
                }
              >
                <path d="M4 6l4 4 4-4" />
              </svg>
            </button>

            {tabDropdownOpen && (
              <div className="absolute left-5 right-5 top-13 z-20 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[rgb(var(--gray-900))] p-1.5 shadow-xl">
                {tabs.map((t) => {
                  const firstPage = t.groups[0]?.pages[0];
                  const active = t.tab === (currentTab ?? tab.tab);
                  return (
                    <Link
                      key={t.tab}
                      href={firstPage ? `/${firstPage.slug.join("/")}` : "/"}
                      onClick={() => {
                        setTabDropdownOpen(false);
                        onClose();
                      }}
                      className={
                        "flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors " +
                        (active
                          ? "bg-gray-100 dark:bg-white/10 text-primary dark:text-primary-light"
                          : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5")
                      }
                    >
                      <span>{t.tab}</span>
                      {active && (
                        <span className="size-1.5 rounded-full bg-primary dark:bg-primary-light" />
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Global Anchors */}
        {anchors.length > 0 && (
          <ul className="list-none px-5 pt-3 pb-1 space-y-1">
            {anchors.map((item) => {
              const iconName = item.icon;
              const iconUrl =
                iconLibrary === "lucide"
                  ? `https://d3gk2c5xim1je2.cloudfront.net/lucide/v1.16.0/${iconName}.svg`
                  : `https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/solid/${iconName}.svg`;

              return (
                <li key={item.href} className="list-none">
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="link nav-anchor pl-4 group flex items-center text-sm leading-6 py-1 gap-3.5 text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
                  >
                    <svg
                      className="size-4 shrink-0 bg-gray-400 dark:bg-gray-500 group-hover:bg-primary dark:group-hover:bg-primary-light transition-colors"
                      aria-hidden="true"
                      style={{
                        maskImage: `url("${iconUrl}")`,
                        WebkitMaskImage: `url("${iconUrl}")`,
                        maskRepeat: "no-repeat",
                        WebkitMaskRepeat: "no-repeat",
                        maskPosition: "center",
                        WebkitMaskPosition: "center",
                        maskSize: "100%",
                      }}
                    />
                    <span>{item.anchor}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}

        {/* Sidebar Nav Items */}
        <div className="scrollbar-common flex-1 overflow-y-auto min-h-0 overscroll-contain touch-pan-y px-5 py-4">
          <div className="text-sm">
            {tab.groups.map((group) => (
              <div key={group.group} className="mb-6 last:mb-0">
                <div
                  className={
                    "sidebar-group-header flex items-center gap-2.5 pl-4 mb-2.5 text-gray-900 dark:text-gray-200 " +
                    (theme === "sequoia" ? "text-xs font-normal" : "text-xs font-semibold capitalize")
                  }
                >
                  <h3 className="sidebar-title text-[length:inherit] font-[inherit]">
                    {group.group}
                  </h3>
                </div>
                <ul className="sidebar-group space-y-px">
                  {group.pages.map((page) => {
                    const activeSlug = currentSlugKey || "index";
                    const active = page.slug.join("/") === activeSlug || page.id === activeSlug;
                    const pageHref = page.id === "index" ? "/" : `/${page.slug.join("/")}`;
                    return (
                      <li key={page.id} className="relative">
                        <Link
                          href={pageHref}
                          onClick={onClose}
                          className={
                            "group flex items-start pr-3 py-1.5 pl-4 gap-x-3 text-left break-words hyphens-auto w-full rounded-md transition-colors " +
                            (active
                              ? "text-primary dark:text-primary-light [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor]"
                              : "text-gray-700 dark:text-gray-400 hover:text-primary hover:dark:text-primary-light")
                          }
                        >
                          <span className="min-w-0 max-w-full break-words hyphens-auto">
                            {page.title}
                          </span>
                          <PagePills page={page} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
