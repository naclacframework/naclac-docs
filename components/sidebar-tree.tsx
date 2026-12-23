// The page tree shared by every sidebar and phone menu: top-level groups that
// are always open, nested groups that collapse, group icons, tags and root
// pages. Each caller picks one of the layouts below, which reproduce that
// sidebar's spacing and colours.
"use client";

import { useState } from "react";
import Link from "next/link";
import type { NavGroup, NavPage } from "@/content/nav";
import { anchorIconUrl } from "@/components/icons";
import { PagePills } from "@/components/page-pills";

type LayoutName = "mint-desktop" | "mint-mobile" | "classic-desktop" | "classic-mobile";

const MINT_LINK =
  "group flex items-start pr-3 py-1.5 cursor-pointer gap-x-3 text-left focus-visible:-outline-offset-2 break-words hyphens-auto rounded-xl w-full outline-offset-[-1px] ";
const MINT_ACTIVE =
  "bg-primary/10 text-primary [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor] dark:text-primary-light dark:bg-primary-light/10";
const MINT_IDLE =
  "hover:bg-gray-600/5 dark:hover:bg-gray-200/5 text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300";
const CLASSIC_LINK = "group flex items-start pr-3 py-1.5 gap-x-3 text-left break-words hyphens-auto w-full transition-colors ";
const CLASSIC_ACTIVE =
  "text-primary dark:text-primary-light [text-shadow:-0.2px_0_0_currentColor,0.2px_0_0_currentColor]";
const CLASSIC_IDLE = "text-gray-700 dark:text-gray-400 hover:text-primary hover:dark:text-primary-light";

const LAYOUTS: Record<
  LayoutName,
  { wrapper: string; group: (index: number) => string; header: string; link: (active: boolean) => string; ids: boolean }
> = {
  "mint-desktop": {
    wrapper: "",
    group: (index) => (index === 0 ? "" : "mt-6 lg:mt-8"),
    header: "sidebar-group-header flex items-center gap-2.5 pl-4 mb-3.5 lg:mb-2.5 font-semibold text-gray-900 dark:text-gray-200",
    link: (active) => MINT_LINK + (active ? MINT_ACTIVE : MINT_IDLE),
    ids: true,
  },
  "mint-mobile": {
    wrapper: "",
    group: (index) => (index === 0 ? "" : "mt-6"),
    header: "sidebar-group-header flex items-center gap-2.5 pl-4 mb-3.5 font-semibold text-gray-900 dark:text-gray-200",
    link: (active) => MINT_LINK + (active ? MINT_ACTIVE : MINT_IDLE),
    ids: false,
  },
  "classic-desktop": {
    wrapper: "flex flex-col mt-2 gap-6 lg:gap-8 first:mt-0",
    group: () => "",
    header: "sidebar-group-header flex items-center gap-2.5 pl-4 mb-3.5 lg:mb-2.5 text-gray-900 dark:text-gray-200 text-xs",
    link: (active) => CLASSIC_LINK + (active ? CLASSIC_ACTIVE : CLASSIC_IDLE),
    ids: true,
  },
  "classic-mobile": {
    wrapper: "",
    group: () => "mb-6 last:mb-0",
    header: "sidebar-group-header flex items-center gap-2.5 pl-4 mb-2.5 text-gray-900 dark:text-gray-200 text-xs",
    link: (active) => CLASSIC_LINK + (active ? CLASSIC_ACTIVE : CLASSIC_IDLE),
    ids: false,
  },
};

function isActive(page: NavPage, activeSlug: string): boolean {
  return page.slug.join("/") === activeSlug || page.id === activeSlug;
}

function hrefOf(page: NavPage): string {
  return page.id === "index" ? "/" : `/${page.slug.join("/")}`;
}

function GroupIcon({ icon, iconLibrary }: { icon?: string; iconLibrary: string }) {
  const url = anchorIconUrl(icon, iconLibrary);
  if (!url) return null;
  return (
    <svg
      className="size-4 shrink-0 bg-gray-400 dark:bg-gray-500"
      aria-hidden="true"
      style={{
        maskImage: `url("${url}")`,
        WebkitMaskImage: `url("${url}")`,
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
        maskSize: "100%",
      }}
    />
  );
}

function GroupTag({ tag }: { tag?: string }) {
  if (!tag) return null;
  return (
    <span className="shrink-0 rounded-md bg-primary/10 px-1 py-0.5 text-[10px] font-bold leading-none text-primary dark:text-primary-light">
      {tag}
    </span>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
      className={"shrink-0 transition-transform " + (open ? "rotate-90" : "")}
    >
      <path d="M4.5 2.5L8 6L4.5 9.5" />
    </svg>
  );
}

export function SidebarTree({
  groups,
  activeSlug,
  layout,
  sequoia = false,
  iconLibrary,
  onNavigate,
}: {
  groups: NavGroup[];
  activeSlug: string;
  layout: LayoutName;
  sequoia?: boolean;
  iconLibrary: string;
  onNavigate?: () => void;
}) {
  const style = LAYOUTS[layout];
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [seen, setSeen] = useState(activeSlug);
  if (seen !== activeSlug) {
    setSeen(activeSlug);
    setOverrides({});
  }

  const headerClass =
    style.header + (layout.startsWith("classic") ? (sequoia ? " font-normal" : " font-semibold capitalize") : "");
  const isOpen = (key: string, group: NavGroup) =>
    overrides[key] ?? (group.expanded === true || group.pages.some((page) => isActive(page, activeSlug)));

  const pageRow = (page: NavPage, depth: number) => {
    const active = isActive(page, activeSlug);
    const href = hrefOf(page);
    return (
      <li
        key={page.id}
        className={"relative" + (style.ids ? " scroll-m-4 first:scroll-m-20" : "")}
        {...(style.ids ? { id: href, "data-title": page.title, "data-active": active ? "true" : undefined } : {})}
      >
        <Link
          href={href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          style={{ paddingLeft: `${1 + depth * 0.75}rem` }}
          className={style.link(active)}
        >
          <span className="min-w-0 max-w-full break-words hyphens-auto">{page.title}</span>
          <PagePills page={page} />
        </Link>
      </li>
    );
  };

  const nestedGroup = (group: NavGroup, key: string, depth: number) => {
    const open = isOpen(key, group);
    const toggle = () => setOverrides((current) => ({ ...current, [key]: !open }));
    const rootActive = group.root ? isActive(group.root, activeSlug) : false;
    const label = (
      <>
        <GroupIcon icon={group.icon} iconLibrary={iconLibrary} />
        <span className="min-w-0 flex-1 break-words">{group.group}</span>
        <GroupTag tag={group.tag} />
      </>
    );
    const rowStyle = { paddingLeft: `${1 + depth * 0.75}rem` };
    return (
      <li key={key} data-nested-group="" className="relative">
        <div className="flex items-center">
          {group.root ? (
            <Link
              href={hrefOf(group.root)}
              onClick={onNavigate}
              aria-current={rootActive ? "page" : undefined}
              style={rowStyle}
              className={style.link(rootActive) + "items-center"}
            >
              {label}
            </Link>
          ) : (
            <button
              type="button"
              onClick={toggle}
              aria-expanded={open}
              style={rowStyle}
              className={style.link(false) + "items-center cursor-pointer"}
            >
              {label}
              <Chevron open={open} />
            </button>
          )}
          {group.root && (
            <button
              type="button"
              onClick={toggle}
              aria-expanded={open}
              aria-label={`${open ? "Collapse" : "Expand"} ${group.group}`}
              className="ml-1 mr-2 flex size-6 shrink-0 items-center justify-center rounded text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
            >
              <Chevron open={open} />
            </button>
          )}
        </div>
        <ul hidden={!open} className="sidebar-group space-y-px">
          {items(group, key, depth + 1)}
        </ul>
      </li>
    );
  };

  const items = (group: NavGroup, key: string, depth: number) =>
    group.items.map((item) =>
      "group" in item ? nestedGroup(item, `${key}/${item.group}`, depth) : pageRow(item, depth)
    );

  return (
    <div className={style.wrapper}>
      {groups.map((group, index) => {
        const key = group.group;
        return (
          <div key={key} className={style.group(index)}>
            <div className={headerClass}>
              <GroupIcon icon={group.icon} iconLibrary={iconLibrary} />
              <h3 className="sidebar-title text-[length:inherit] font-[inherit] leading-[inherit]">
                {group.root ? (
                  <Link
                    href={hrefOf(group.root)}
                    onClick={onNavigate}
                    className={isActive(group.root, activeSlug) ? "text-primary dark:text-primary-light" : "hover:text-primary dark:hover:text-primary-light"}
                  >
                    {group.group}
                  </Link>
                ) : (
                  <span>{group.group}</span>
                )}
              </h3>
              <GroupTag tag={group.tag} />
            </div>
            <ul className="sidebar-group space-y-px">{items(group, key, 0)}</ul>
          </div>
        );
      })}
    </div>
  );
}
