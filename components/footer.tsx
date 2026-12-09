// File: website/naclac-docs/components/footer.tsx
// Purpose: Renders documentation footer containing social channel links with Mintlify-matching styling.

import type { SiteConfig } from "@/content/nav";

const SOCIAL_ICON_MAP: Record<string, string> = {
  x: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/brands/x-twitter.svg",
  twitter: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/brands/x-twitter.svg",
  discord: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/brands/discord.svg",
  telegram: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/brands/telegram.svg",
  github: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/brands/github.svg",
  website: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/solid/earth-americas.svg",
  globe: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/solid/earth-americas.svg",
  linkedin: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/brands/linkedin.svg",
  youtube: "https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/brands/youtube.svg",
};

/** Renders the bottom page footer with configured social channel links using masked SVG icons. */
export function Footer({ socials }: { socials?: Record<string, string> }) {
  if (!socials || Object.keys(socials).length === 0) {
    return null;
  }

  const entries = Object.entries(socials);

  return (
    <footer
      id="footer"
      className="flex gap-12 justify-between pt-10 border-t border-gray-100 sm:flex dark:border-gray-800/50 pb-28 mt-16"
    >
      <div className="flex gap-6 flex-wrap">
        {entries.map(([key, href]) => {
          const lowerKey = key.toLowerCase();
          const iconUrl =
            SOCIAL_ICON_MAP[lowerKey] ??
            `https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/brands/${lowerKey}.svg`;

          return (
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="h-fit"
            >
              <span className="sr-only">{key}</span>
              <svg
                className="forced-colors:forced-color-adjust-none forced-colors:bg-[color:CanvasText]! w-5 h-5 bg-gray-400 dark:bg-gray-500 hover:bg-gray-500 dark:hover:bg-gray-400 transition-colors"
                aria-hidden="true"
                style={{
                  maskImage: `url("${iconUrl}")`,
                  WebkitMaskImage: `url("${iconUrl}")`,
                  maskRepeat: "no-repeat",
                  WebkitMaskRepeat: "no-repeat",
                  maskPosition: "center",
                  WebkitMaskPosition: "center",
                }}
              />
            </a>
          );
        })}
      </div>
    </footer>
  );
}
