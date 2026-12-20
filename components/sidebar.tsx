import Link from "next/link";
import { PagePills } from "@/components/page-pills";
import type { AnchorItem, NavTab } from "@/content/nav";

export function Sidebar({
  tab,
  currentSlugKey,
  anchors = [],
  theme,
  iconLibrary = "fontawesome",
}: {
  tab: NavTab;
  currentSlugKey: string;
  anchors?: AnchorItem[];
  theme: "luma" | "sequoia";
  iconLibrary?: string;
}) {
  const isSequoia = theme === "sequoia";
  const activeSlug = currentSlugKey || "index";

  return (
    <div className="contents">
      <nav
        id="sidebar-content"
        aria-label="Pages"
        className={
          "scrollbar-common fixed left-0 bottom-0 z-20 hidden overflow-y-auto overscroll-contain lg:block text-sm " +
          (isSequoia
            ? "top-24 w-72 border-r border-gray-100 dark:border-white/10 px-6 py-6"
            : "top-12 w-56 pl-6 pr-4 py-6")
        }
      >
      <div id="navigation-items" className="min-w-0 flex-1 min-h-0">
        {anchors.length > 0 && (
          <ul className="list-none mb-6 space-y-1">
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
                    className="link nav-anchor pl-4 group flex items-center lg:text-sm lg:leading-6 py-1 gap-3.5 text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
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
        <div className="flex flex-col mt-2 gap-6 lg:gap-8 first:mt-0">
          {tab.groups.map((group) => (
            <div key={group.group}>
              <div
                className={
                  "sidebar-group-header flex items-center gap-2.5 pl-4 mb-3.5 lg:mb-2.5 text-gray-900 dark:text-gray-200 text-xs " +
                  (isSequoia ? "font-normal" : "font-semibold capitalize")
                }
              >
                <h3 className="sidebar-title">{group.group}</h3>
              </div>
              <ul className="sidebar-group space-y-px flex flex-col">
                {group.pages.map((page) => {
                  const active = page.slug.join("/") === activeSlug || page.id === activeSlug;
                  const pageHref = page.id === "index" ? "/" : `/${page.slug.join("/")}`;
                  return (
                    <li
                      key={page.id}
                      id={pageHref}
                      data-title={page.title}
                      data-active={active ? "true" : undefined}
                    >
                      <Link
                        href={pageHref}
                        data-active={active ? "true" : undefined}
                        className={
                          "group flex items-start pr-3 py-1.5 pl-4 gap-x-3 text-left break-words hyphens-auto w-full transition-colors " +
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
    </nav>
  </div>
  );
}
