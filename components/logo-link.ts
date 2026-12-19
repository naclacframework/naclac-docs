import type { Switcher } from "@/content/nav";

/** Where the logo links to: the `logo.href` setting, else the first page of the selected language, version or product, else the home page. */
export function logoLink(configured: string | undefined, switcher: Switcher | null): string {
  if (configured !== undefined) return configured;
  return switcher ? switcher.options[switcher.current].href : "/";
}
