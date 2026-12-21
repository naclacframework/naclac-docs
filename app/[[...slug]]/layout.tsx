import { notFound } from "next/navigation";
import { findRedirect, findTabForSlug, isListedPage, getFlatPages, getGithubStars, getSiteConfig, getSwitcher, getTabs } from "@/content/nav";
import { TopNav } from "@/components/top-nav";
import { Sidebar } from "@/components/sidebar";
import { Toc } from "@/components/toc";
import { PageTransition } from "@/components/page-transition";
import { PageScrollbar } from "@/components/page-scrollbar";
import { Footer } from "@/components/footer";
import { MintNavbar } from "@/components/mint/navbar";
import { MintSidebar } from "@/components/mint/sidebar";
import { MintToc } from "@/components/mint/toc";
import { MintFooter } from "@/components/mint/page-parts";
import { SiteBanner } from "@/components/site-banner";

interface DocsLayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug?: string[] }>;
}

export default async function DocsLayout({
  children,
  params,
}: DocsLayoutProps) {
  const { slug } = await params;
  if (findRedirect(slug)) return <>{children}</>;
  if (!isListedPage(slug)) notFound();
  const tabs = getTabs(slug);
  const currentTab = findTabForSlug(slug);
  if (!currentTab) {
    throw new Error(`Page "${slug?.join("/") ?? "index"}" belongs to a tab that docs.json navigation does not list.`);
  }
  const currentSlugKey = slug?.join("/") ?? "";
  const currentPath = !slug || slug.length === 0 ? "/" : `/${slug.join("/")}`;
  const pages = getFlatPages(slug);
  const switcher = getSwitcher(slug);
  const site = getSiteConfig();
  const stars = await getGithubStars(site.githubUrl);

  if (site.theme === "mint") {
    return (
      <div
        className="relative antialiased text-gray-500 dark:text-gray-400 min-h-screen"
        style={{ "--topbar-tabs-height": tabs.length > 1 ? "3rem" : "0rem" } as React.CSSProperties}
      >
        {site.banner && <SiteBanner banner={site.banner} />}
        <MintNavbar
          tabs={tabs}
          currentTab={currentTab.tab}
          currentSlugKey={currentSlugKey}
          pages={pages}
          site={site}
          stars={stars}
          switcher={switcher}
        />
        <div className="max-lg:contents lg:flex lg:w-full">
          <div className="max-lg:contents lg:flex-1 lg:min-w-0 lg:overflow-x-clip">
            <div className="max-w-8xl px-4 mx-auto lg:px-8 lg:flex">
              <MintSidebar
                tab={currentTab}
                currentSlugKey={currentSlugKey}
                anchors={site.anchors}
                iconLibrary={site.icons?.library ?? "fontawesome"}
              />
              <main id="content-container" className="lg:flex-1 lg:min-w-0">
                <div className="flex flex-row-reverse gap-12 box-border w-full pt-40 lg:pt-10">
                  <div
                    id="api-example-slot"
                    className="hidden xl:block xl:empty:hidden self-start sticky w-[24rem] max-w-[28rem] overflow-y-auto pb-6 base-ui-disable-scrollbar max-h-[calc(100vh-6.5rem-var(--topbar-tabs-height,0rem))] top-[calc(6.5rem+var(--topbar-tabs-height,0rem))]"
                  />
                  <MintToc />
                  <div
                    id="content-area"
                    data-current-path={currentPath}
                    className="relative grow box-border flex-col w-full mx-auto px-1 lg:pl-[5.7rem] lg:-ml-12 xl:w-[calc(100%-28rem)] lg:max-w-[calc(var(--content-width,100vw)+5.95rem)]"
                  >
                    {children}
                    <MintFooter socials={site.footer?.socials} links={site.footer?.links} />
                  </div>
                </div>
              </main>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip w-full max-w-full">
      {site.theme === "luma" && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[480px] bg-[radial-gradient(ellipse_60%_50%_at_50%_-20%,rgb(var(--primary)_/_0.08),transparent)] dark:bg-[radial-gradient(ellipse_60%_50%_at_50%_-20%,rgb(var(--primary)_/_0.12),transparent)]"
        />
      )}
      {site.banner && <SiteBanner banner={site.banner} />}
      <TopNav
        tabs={tabs}
        currentTab={currentTab.tab}
        currentSlugKey={currentSlugKey}
        pages={pages}
        site={site}
        stars={stars}
        switcher={switcher}
      />
      <div
        id="content-container"
        className={
          "api-slot-host relative flex w-full flex-1 min-w-0 " +
          (site.theme === "sequoia" ? "lg:pl-72 xl:pr-72" : "lg:pl-56 xl:pr-72")
        }
      >
        <Sidebar
          tab={currentTab}
          currentSlugKey={currentSlugKey}
          anchors={site.anchors}
          theme={site.theme}
          iconLibrary={site.icons?.library}
        />
        <main
          id="content-area"
          data-current-path={currentPath}
          className={
            "w-full max-w-[43.5rem] pt-8 pb-16 px-6 min-w-0 flex-1 overflow-x-clip " +
            (site.theme === "sequoia"
              ? "content-area-sequoia"
              : "content-area-luma")
          }
        >
          <PageTransition>{children}</PageTransition>
          <Footer socials={site.footer?.socials} links={site.footer?.links} />
        </main>
        <div
          id="api-example-slot"
          className={
            "hidden xl:block xl:empty:hidden fixed right-0 bottom-0 z-20 w-[26rem] overflow-y-auto overscroll-contain px-5 pt-8 pb-12 " +
            (site.theme === "luma" ? "top-12" : "top-24 border-l border-gray-100 dark:border-white/10")
          }
        />
        <Toc theme={site.theme} />
      </div>
      <PageScrollbar />
    </div>
  );
}
