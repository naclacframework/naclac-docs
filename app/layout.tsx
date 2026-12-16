import type { Metadata } from "next";
import localFont from "next/font/local";
import { themeBootstrapScript } from "@/components/theme-toggle";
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

export async function generateMetadata(): Promise<Metadata> {
  const site = getSiteConfig();
  return {
    title: site.name,
    description: site.description,
    icons: { icon: site.favicon ?? "/favicon.ico" },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const site = getSiteConfig();

  return (
    <html
      lang="en"
      className={`${inter.variable} ${paperMono.variable} antialiased`}
      data-docs-theme={site.theme}
      data-icon-library={site.icons?.library ?? "fontawesome"}
      suppressHydrationWarning
    >
      <head>
        <script
          id="theme-bootstrap"
          dangerouslySetInnerHTML={{ __html: themeBootstrapScript }}
        />
        <script
          id="docs-path-tracker"
          dangerouslySetInnerHTML={{
            __html: `!function(){var p=(location.pathname||"").split("?")[0].split("#")[0]||"";p=""===p||"index"===p?"/":(p.charAt(0)==="/"?p:"/"+p);document.documentElement.setAttribute("data-current-path",p);}();`,
          }}
        />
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

