export type Font = { family: string; weight?: number; source?: string; format?: "woff" | "woff2" };
export type Fonts = { heading?: Font; body?: Font };

export function resolveFonts(raw: unknown): { fonts: Fonts | null; warnings: string[] };
export function localFontPaths(fonts: Fonts): string[];
export function googleFontsUrl(fonts: Fonts): string | null;
export function fontStyles(fonts: Fonts): string;
