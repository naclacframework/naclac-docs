// Header for the `mint` theme: logo, search bar, navbar links, GitHub
// button and theme menu on a 4rem row, with the navigation tabs on a second
// 3rem row on desktop; logo + icon actions and a breadcrumb drawer trigger
// on smaller screens.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { FlatPage, NavTab, SiteConfig } from "@/content/nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoLink } from "@/components/logo-link";
import { VariantSwitcher } from "@/components/variant-switcher";
import type { Switcher } from "@/content/nav";
import { Search } from "@/components/search";
import { MintMobileNavbarMenu, MobileSidebarDrawer } from "@/components/mobile-nav";

const ICON_PATHS = {
  search: (
    <>
      <path d="M15.25 15.25L11.285 11.285" />
      <path d="M7.75 12.75C10.5114 12.75 12.75 10.5114 12.75 7.75C12.75 4.98858 10.5114 2.75 7.75 2.75C4.98858 2.75 2.75 4.98858 2.75 7.75C2.75 10.5114 4.98858 12.75 7.75 12.75Z" />
    </>
  ),
  menu: (
    <>
      <path d="M2.25 9H15.75" />
      <path d="M2.25 3.75H15.75" />
      <path d="M2.25 14.25H15.75" />
    </>
  ),
  chevronRight: <path d="M6.5 2.75L12.75 9L6.5 15.25" />,
  more: (
    <>
      <circle cx="9" cy="3.75" r="0.75" fill="currentColor" />
      <circle cx="9" cy="9" r="0.75" fill="currentColor" />
      <circle cx="9" cy="14.25" r="0.75" fill="currentColor" />
    </>
  ),
};

function Icon({ name, className }: { name: keyof typeof ICON_PATHS; className: string }) {
  return (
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
      className={className}
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

function GithubMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.25.8-.57v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2.9-.3 2-.4 3-.4s2.1.1 3 .4c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

function Logo({ site, href, imageClassName, textClassName }: { site: SiteConfig; href: string; imageClassName: string; textClassName: string }) {
  return (
    <Link href={href} className="select-none" style={{ WebkitTouchCallout: "none" }}>
      <span className="sr-only">{site.name} home page</span>
      {site.logo ? (
        <>
          {site.logo.light && (
            <img src={site.logo.light} alt={`${site.name} logo`} className={`${imageClassName} block dark:hidden`} />
          )}
          {site.logo.dark && (
            <img src={site.logo.dark} alt={`${site.name} logo`} className={`${imageClassName} hidden dark:block`} />
          )}
        </>
      ) : (
        <div className={textClassName}>{site.name}</div>
      )}
    </Link>
  );
}

function tabHref(tab: NavTab): string {
  const first = tab.groups[0]?.pages[0];
  if (!first) {
    throw new Error(`Tab "${tab.tab}" has no pages. Add a page to one of its groups in docs.json.`);
  }
  return first.id === "index" ? "/" : `/${first.slug.join("/")}`;
}

export function MintNavbar({
  tabs,
  currentTab,
  currentSlugKey,
  pages,
  site,
  stars,
  switcher,
}: {
  tabs: NavTab[];
  currentTab: string;
  currentSlugKey: string;
  pages: FlatPage[];
  site: SiteConfig;
  stars: number | null;
  switcher: Switcher | null;
}) {
  const homeHref = logoLink(site.logo?.href, switcher);
  const [searchOpen, setSearchOpen] = useState(false);
  const [navbarMenuOpen, setNavbarMenuOpen] = useState(false);
  const [sidebarDrawerOpen, setSidebarDrawerOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(/(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent));
  }, []);

  const activeTab = tabs.find((t) => t.tab === currentTab);
  if (!activeTab) {
    throw new Error(`Current tab "${currentTab}" is not in docs.json navigation.`);
  }
  const activeSlug = currentSlugKey || "index";
  const currentGroup = activeTab.groups.find((g) =>
    g.pages.some((p) => p.slug.join("/") === activeSlug || p.id === activeSlug)
  );
  const currentPage = currentGroup?.pages.find((p) => p.slug.join("/") === activeSlug || p.id === activeSlug);
  const githubRepo = site.githubUrl?.replace(/^https?:\/\/(www\.)?github\.com\//, "").replace(/\/$/, "");
  const hasTabs = tabs.length > 1;
  const mobileMenuLinks = [
    ...site.navbarLinks,
    ...(site.githubUrl && githubRepo ? [{ label: githubRepo, href: site.githubUrl }] : []),
    ...(site.primaryButton ? [site.primaryButton] : []),
  ];

  return (
    <>
      <header id="navbar" className="z-30 fixed lg:sticky top-0 w-full">
        <div className="absolute w-full h-full flex-none border-b border-gray-500/5 dark:border-gray-300/[0.06] bg-background-light dark:bg-background-dark" />
        <div className="max-w-8xl mx-auto relative">
          <div className="relative">
            <div className="flex items-center lg:px-12 h-16 min-w-0 mx-4 lg:mx-0">
              <div
                className={
                  "h-full relative flex-1 flex items-center gap-x-4 min-w-0 border-b border-gray-500/5 dark:border-gray-300/[0.06] " +
                  (hasTabs ? "" : "lg:border-b-0")
                }
              >
                <div className="flex-1 flex items-center gap-x-4">
                  <Logo
                    href={homeHref}
                    site={site}
                    imageClassName="nav-logo w-auto h-7 relative object-contain shrink-0"
                    textClassName="nav-logo inline-block text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight dark:text-gray-200"
                  />
                </div>

                <div className="relative hidden lg:flex items-center flex-1 z-20 gap-2.5">
                  <button
                    type="button"
                    id="search-bar-entry"
                    aria-label="Search..."
                    onClick={() => setSearchOpen(true)}
                    className="group/search flex pointer-events-auto rounded-xl w-full items-center text-sm leading-6 h-9 pl-3.5 pr-3 text-gray-500 dark:text-white/50 bg-background-light dark:bg-background-dark dark:brightness-[1.1] dark:ring-1 dark:hover:brightness-[1.25] ring-1 ring-gray-400/30 hover:ring-gray-600/30 dark:ring-gray-600/30 dark:hover:ring-gray-500/30 justify-between truncate gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        name="search"
                        className="size-4 min-w-4 flex-none text-gray-700 group-hover/search:text-gray-800 dark:text-gray-400 dark:group-hover/search:text-gray-200"
                      />
                      <div className="truncate min-w-0">Search...</div>
                    </div>
                    <span className="flex-none text-xs font-semibold">{isMac ? "⌘K" : "Ctrl K"}</span>
                  </button>
                </div>

                <div className="flex-1 relative hidden lg:flex items-center ml-auto justify-end space-x-4">
                  {(site.navbarLinks.length > 0 || githubRepo) && (
                    <nav aria-label="Main" className="text-sm">
                      <ul className="flex space-x-6 items-center">
                        {site.navbarLinks.map((link) => (
                          <li key={link.href} className="navbar-link">
                            <a
                              href={link.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 whitespace-nowrap font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300"
                            >
                              <span className="min-w-0 truncate">{link.label}</span>
                            </a>
                          </li>
                        ))}
                        {site.githubUrl && githubRepo && (
                          <li className="cursor-pointer max-w-full flex">
                            <a
                              href={site.githubUrl}
                              target="_blank"
                              rel="noreferrer"
                              title={githubRepo}
                              className="group flex items-center rounded-md hover:text-primary dark:hover:text-primary-light min-w-0"
                            >
                              <div className="flex items-center gap-1.5 h-8 min-w-0">
                                <div className="flex items-center gap-2 min-w-0">
                                  <GithubMark className="size-4 shrink-0 text-gray-700 dark:text-gray-300 group-hover:text-primary dark:group-hover:text-primary-light" />
                                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-primary dark:group-hover:text-primary-light truncate">
                                    {githubRepo}
                                  </span>
                                </div>
                                {stars !== null && (
                                  <span className="ml-1 shrink-0 text-sm">{stars.toLocaleString("en-US")}</span>
                                )}
                              </div>
                            </a>
                          </li>
                        )}
                      </ul>
                    </nav>
                  )}
                  {site.primaryButton && (
                    <a
                      href={site.primaryButton.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group px-4 py-1.5 relative inline-flex items-center text-sm font-medium whitespace-nowrap"
                    >
                      <span className="absolute inset-0 bg-primary-dark rounded-xl group-hover:opacity-90" />
                      <span className="z-10 text-white">{site.primaryButton.label}</span>
                    </a>
                  )}
                  {switcher && <VariantSwitcher switcher={switcher} />}
                  <div className="flex items-center">
                    <ThemeToggle variant="plain" strict={site.appearance.strict} />
                  </div>
                </div>

                <div className="flex lg:hidden items-center gap-3">
                  <button
                    type="button"
                    id="search-bar-entry-mobile"
                    onClick={() => setSearchOpen(true)}
                    className="text-gray-500 w-8 h-8 flex items-center justify-center hover:text-gray-600 dark:text-gray-400 dark:hover:text-gray-300"
                  >
                    <span className="sr-only">Search...</span>
                    <Icon name="search" className="size-4 [&_path]:[stroke-width:2]" />
                  </button>
                  {(mobileMenuLinks.length > 0 || switcher !== null) && (
                    <button
                      type="button"
                      aria-label="More actions"
                      onClick={() => setNavbarMenuOpen((v) => !v)}
                      className="h-7 w-5 flex items-center justify-center relative text-gray-500 hover:text-gray-600 dark:text-gray-400 dark:hover:text-gray-300 after:content-[''] after:absolute after:-inset-y-2 after:-left-1 after:-right-4"
                    >
                      <Icon name="more" className="size-4 shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSidebarDrawerOpen(true)}
              className="flex items-center h-14 py-4 px-5 lg:hidden focus:outline-0 w-full text-left"
            >
              <div className="text-gray-500 hover:text-gray-600 dark:text-gray-400 dark:hover:text-gray-300">
                <span className="sr-only">Navigation</span>
                <Icon name="menu" className="size-4 shrink-0" />
              </div>
              <div className="ml-4 flex text-sm leading-6 whitespace-nowrap min-w-0 space-x-3 overflow-hidden">
                {currentGroup && (
                  <div className="flex items-center space-x-3 shrink-0">
                    <span>{currentGroup.group}</span>
                    <Icon name="chevronRight" className="size-3 text-gray-400 shrink-0" />
                  </div>
                )}
                {currentPage && (
                  <div className="font-semibold text-gray-900 truncate dark:text-gray-200 min-w-0 flex-1">
                    {currentPage.title}
                  </div>
                )}
              </div>
            </button>
          </div>

          {hasTabs && (
            <div className="hidden lg:flex px-12 h-12">
              <div className="nav-tabs h-full flex text-sm gap-x-6">
                {tabs.map((tab) => {
                  const active = tab.tab === currentTab;
                  return (
                    <Link
                      key={tab.tab}
                      href={tabHref(tab)}
                      data-active={active ? "true" : undefined}
                      aria-current={active ? "location" : undefined}
                      className={
                        "link nav-tabs-item group relative h-full gap-2 flex items-center font-medium hover:text-gray-800 dark:hover:text-gray-300 " +
                        (active
                          ? "text-gray-800 dark:text-gray-200 [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor]"
                          : "text-gray-600 dark:text-gray-400")
                      }
                    >
                      {tab.tab}
                      <div
                        className={
                          "absolute bottom-0 h-[1.5px] w-full left-0 " +
                          (active ? "bg-primary dark:bg-primary-light" : "group-hover:bg-gray-200 dark:group-hover:bg-gray-700")
                        }
                      />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <MintMobileNavbarMenu
          open={navbarMenuOpen}
          onClose={() => setNavbarMenuOpen(false)}
          links={mobileMenuLinks}
          switcher={switcher}
        />
      </header>

      <Search pages={pages} open={searchOpen} onOpenChange={setSearchOpen} hideTrigger variant="mint" />

      <MobileSidebarDrawer
        open={sidebarDrawerOpen}
        onClose={() => setSidebarDrawerOpen(false)}
        tabs={tabs}
        currentTab={currentTab}
        tab={activeTab}
        currentSlugKey={currentSlugKey}
        siteName={site.name}
        logo={site.logo}
        anchors={site.anchors}
        theme={site.theme}
        iconLibrary={site.icons?.library}
        appearanceStrict={site.appearance.strict}
        homeHref={homeHref}
      />
    </>
  );
}
