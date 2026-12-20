// Desktop sidebar for the `mint` theme: a sticky 18rem column below the
// header listing the current tab's groups, with the active page shown as a
// tinted pill.
import Link from "next/link";
import type { AnchorItem, NavTab } from "@/content/nav";
import { anchorIconUrl } from "@/components/icons";
import { PagePills } from "@/components/page-pills";

export function MintSidebar({
  tab,
  currentSlugKey,
  anchors,
  iconLibrary,
}: {
  tab: NavTab;
  currentSlugKey: string;
  anchors: AnchorItem[];
  iconLibrary: string;
}) {
  const activeSlug = currentSlugKey || "index";

  return (
    <nav
      id="sidebar"
      aria-label="Pages"
      className="z-20 hidden lg:block sticky self-start shrink-0 w-(--sidebar-width,18rem) top-[calc(4rem+var(--topbar-tabs-height,0rem))] h-[calc(100dvh-4rem-var(--topbar-tabs-height,0rem))]"
    >
      <div id="sidebar-content" className="min-w-0 absolute inset-0 z-10">
        <div className="size-full overflow-y-auto overscroll-contain pr-8 pb-10 base-ui-disable-scrollbar">
          <div className="relative lg:text-sm lg:leading-6">
            <div className="sticky top-0 h-8 pointer-events-none z-10 bg-linear-to-b from-background-light dark:from-background-dark" />
            <div id="navigation-items">
              {anchors.length > 0 && (
                <ul className="list-none mb-6 space-y-1">
                  {anchors.map((item) => {
                    const iconUrl = anchorIconUrl(item.icon, iconLibrary);
                    return (
                      <li key={item.href} className="list-none">
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noreferrer"
                          className="link nav-anchor pl-4 group flex items-center lg:text-sm lg:leading-6 py-1 gap-3.5 font-medium text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300"
                        >
                          {iconUrl && (
                            <svg
                              className="size-4 shrink-0 bg-gray-400 dark:bg-gray-500 group-hover:bg-primary dark:group-hover:bg-primary-light"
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
                          )}
                          <span>{item.anchor}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
              {tab.groups.map((group, index) => (
                <div key={group.group} className={index === 0 ? undefined : "mt-6 lg:mt-8"}>
                  <div className="sidebar-group-header flex items-center gap-2.5 pl-4 mb-3.5 lg:mb-2.5 font-semibold text-gray-900 dark:text-gray-200">
                    <h3 className="sidebar-title text-[length:inherit] font-[inherit] leading-[inherit]">
                      <span>{group.group}</span>
                    </h3>
                  </div>
                  <ul className="sidebar-group space-y-px">
                    {group.pages.map((page) => {
                      const active = page.slug.join("/") === activeSlug || page.id === activeSlug;
                      const href = page.id === "index" ? "/" : `/${page.slug.join("/")}`;
                      return (
                        <li
                          key={page.id}
                          id={href}
                          className="relative scroll-m-4 first:scroll-m-20"
                          data-active={active ? "true" : undefined}
                        >
                          <Link
                            href={href}
                            aria-current={active ? "page" : undefined}
                            style={{ paddingLeft: "1rem" }}
                            className={
                              "group flex items-start pr-3 py-1.5 cursor-pointer gap-x-3 text-left focus-visible:-outline-offset-2 break-words hyphens-auto rounded-xl w-full outline-offset-[-1px] " +
                              (active
                                ? "bg-primary/10 text-primary [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor] dark:text-primary-light dark:bg-primary-light/10"
                                : "hover:bg-gray-600/5 dark:hover:bg-gray-200/5 text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300")
                            }
                          >
                            <div className="flex-1 flex min-w-0 items-start gap-x-2.5">
                              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 [word-break:break-word]">
                                <span className="min-w-0 max-w-full break-words hyphens-auto">{page.title}</span>
                              </div>
                              <PagePills page={page} />
                            </div>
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
      </div>
    </nav>
  );
}
