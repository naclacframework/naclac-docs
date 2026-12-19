// The site-wide banner from docs.json's `banner` setting, shown above the
// navbar on every page and dismissible when the setting says so.
"use client";

import { useEffect, useState } from "react";
import type { Banner } from "@/content/nav";
import { renderInlineMarkdown } from "@/mdx/inline-markdown";

const TYPE_CLASS: Record<Banner["type"], string> = {
  info: "bg-primary dark:bg-primary-dark",
  warning: "bg-amber-600",
  critical: "bg-red-600",
};

function storageKey(content: string): string {
  return `banner-dismissed:${content}`;
}

export function SiteBanner({ banner }: { banner: Banner }) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (banner.dismissible && window.localStorage.getItem(storageKey(banner.content)) === "1") {
      setDismissed(true);
    }
  }, [banner]);

  if (dismissed) return null;

  const overrides =
    (banner.color?.light ? " banner-light-override" : "") + (banner.color?.dark ? " banner-dark-override" : "");
  return (
    <div
      role="region"
      aria-label="Announcement"
      data-component-part="banner"
      className={`relative flex items-center justify-center px-10 py-2 text-center text-sm text-white ${TYPE_CLASS[banner.type]}${overrides}`}
      style={{ "--banner-light": banner.color?.light, "--banner-dark": banner.color?.dark } as React.CSSProperties}
    >
      <p className="m-0 [&_a]:text-white [&_a]:underline">{renderInlineMarkdown(banner.content)}</p>
      {banner.dismissible && (
        <button
          type="button"
          aria-label="Dismiss announcement"
          onClick={() => {
            window.localStorage.setItem(storageKey(banner.content), "1");
            setDismissed(true);
          }}
          className="absolute right-3 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-white/80 hover:text-white"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M2 2L10 10M10 2L2 10" />
          </svg>
        </button>
      )}
    </div>
  );
}
