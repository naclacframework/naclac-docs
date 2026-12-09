// Resolves docs.json icon names to the SVG URLs used as CSS masks.

/**
 * URL of the SVG for `icon` in the configured icon library, or null when no
 * icon is set. A full URL or root-relative path is used as-is.
 */
export function anchorIconUrl(icon: string | undefined, iconLibrary: string): string | null {
  if (!icon) return null;
  if (/^(https?:)?\/\//.test(icon) || icon.startsWith("/")) return icon;
  if (iconLibrary === "lucide") {
    return `https://d3gk2c5xim1je2.cloudfront.net/lucide/v1.16.0/${icon}.svg`;
  }
  if (iconLibrary === "fontawesome") {
    return `https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/solid/${icon}.svg`;
  }
  throw new Error(
    `Naclac Error: docs.json icons.library "${iconLibrary}" is not supported. Use "fontawesome" or "lucide".`
  );
}
