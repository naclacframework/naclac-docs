import type { Metadata } from "next";
import localFont from "next/font/local";
import { themeBootstrapScript } from "@/components/theme-bootstrap";
import { fontStyles, googleFontsUrl, type Fonts } from "@/content/fonts.mjs";
import { getSiteConfig } from "@/content/nav";
import "./globals.css";

const inter = localFont({
  src: "./fonts/inter/Inter-Variable-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const paperMono = localFont({
  src: "./fonts/paper-mono/PaperMono-Variable.woff2",
  variable: "--font-paper-mono",
  weight: "100 800",
  display: "swap",
});

function faviconIcons(favicon: ReturnType<typeof getSiteConfig>["favicon"]): Metadata["icons"] {
  if (favicon === undefined) return undefined;
  if (typeof favicon === "string") return { icon: favicon };
  return {
    icon: [
      { url: favicon.light, media: "(prefers-color-scheme: light)" },
      { url: favicon.dark, media: "(prefers-color-scheme: dark)" },
    ],
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const site = getSiteConfig();
  return {
    title: site.name,
    description: site.description,
    icons: faviconIcons(site.favicon),
  };
}

function FontHead({ fonts }: { fonts: Fonts }) {
  const googleUrl = googleFontsUrl(fonts);
  return (
    <>
      {googleUrl && (
        <>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link rel="stylesheet" href={googleUrl} />
        </>
      )}
      <style id="docs-fonts" dangerouslySetInnerHTML={{ __html: fontStyles(fonts) }} />
    </>
  );
}

const PROPERTY_META =/^(og|article|book|profile|fb|music|video):/;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const site = getSiteConfig();

  return (
    <html
      lang="en"
      className={`${inter.variable} ${paperMono.variable} antialiased`}
      data-docs-theme={site.theme}
      data-appearance-default={site.appearance.default}
      data-appearance-strict={String(site.appearance.strict)}
      data-icon-library={site.icons?.library ?? "fontawesome"}
      suppressHydrationWarning
    >
      <head>
        <script
          id="theme-bootstrap"
          dangerouslySetInnerHTML={{ __html: themeBootstrapScript(site.appearance.default, site.appearance.strict) }}
        />
        <script
          id="docs-path-tracker"
          dangerouslySetInnerHTML={{
            __html: `!function(){var p=(location.pathname||"").split("?")[0].split("#")[0]||"";p=""===p||"index"===p?"/":(p.charAt(0)==="/"?p:"/"+p);document.documentElement.setAttribute("data-current-path",p);}();`,
          }}
        />
        {site.fonts && <FontHead fonts={site.fonts} />}
        {site.banner?.dismissible && (
          <script
            id="banner-bootstrap"
            dangerouslySetInnerHTML={{
              __html: `try{if(localStorage.getItem(${JSON.stringify(`banner-dismissed:${site.banner.content}`).replace(/</g, "\\u003c")})==="1")document.documentElement.setAttribute("data-banner-dismissed","")}catch(e){}`,
            }}
          />
        )}
        {Object.entries(site.metatags).map(([name, content]) =>
          PROPERTY_META.test(name) ? (
            <meta key={name} property={name} content={content} />
          ) : (
            <meta key={name} name={name} content={content} />
          )
        )}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css"
          crossOrigin="anonymous"
        />
        <style
          id="docs-brand-theme"
          dangerouslySetInnerHTML={{
            __html: `
              :root {
                --primary: ${site.colors.primaryRgb};
                --primary-light: ${site.colors.lightRgb};
                --primary-dark: ${site.colors.darkRgb};
                --tooltip-foreground: 255 255 255;
                --background-light: ${site.cssVariables.backgroundLight};
                --background-dark: ${site.cssVariables.backgroundDark};
                --gray-50: ${site.cssVariables.gray50};
                --gray-100: ${site.cssVariables.gray100};
                --gray-200: ${site.cssVariables.gray200};
                --gray-300: ${site.cssVariables.gray300};
                --gray-400: ${site.cssVariables.gray400};
                --gray-500: ${site.cssVariables.gray500};
                --gray-600: ${site.cssVariables.gray600};
                --gray-700: ${site.cssVariables.gray700};
                --gray-800: ${site.cssVariables.gray800};
                --gray-900: ${site.cssVariables.gray900};
                --gray-950: ${site.cssVariables.gray950};
              }
            `,
          }}
        />
        {site.customCss && (
          <style
            id="docs-custom-css"
            dangerouslySetInnerHTML={{ __html: site.customCss }}
          />
        )}
      </head>
      <body>{children}</body>
    </html>
  );
}

