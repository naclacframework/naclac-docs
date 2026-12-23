// Desktop sidebar for the `mint` theme: a sticky 18rem column below the
// header listing the current tab's groups, with the active page shown as a
// tinted pill.
import type { AnchorItem, NavTab } from "@/content/nav";
import { anchorIconUrl } from "@/components/icons";
import { SidebarTree } from "@/components/sidebar-tree";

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
              <SidebarTree groups={tab.groups} activeSlug={activeSlug} layout="mint-desktop" iconLibrary={iconLibrary} />
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
