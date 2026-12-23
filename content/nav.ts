import fs from "node:fs";
import path from "node:path";
import { CONTENT_DIR } from "./config";
import { parseFrontmatter } from "./frontmatter";
import { generatedPages, loadDocsJson } from "./docs-json.mjs";
import { resolveFonts, type Fonts } from "./fonts.mjs";
import { normalizeNavigation, type NavigationKind, type NormalizedGroup } from "./navigation.mjs";
import type { RedirectPattern } from "./redirect-match";
import { getRedirects, type Redirect, type Redirects } from "./redirects";

export type AnchorItem = {
  anchor: string;
  icon: string;
  href: string;
};

type RawAnchor = { anchor?: unknown; icon?: unknown; href?: unknown };

/** Returns the global anchors of docs.json, throwing when one lacks its name, icon or link. */
function resolveAnchors(raw: unknown): AnchorItem[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error('docs.json navigation.global.anchors must be a list.');
  return raw.map((entry: RawAnchor, index) => {
    const where = `docs.json navigation.global.anchors[${index}]`;
    if (typeof entry?.anchor !== "string") throw new Error(`${where}: needs an "anchor" name.`);
    if (typeof entry.href !== "string") throw new Error(`${where}: anchor "${entry.anchor}" needs an "href".`);
    if (typeof entry.icon !== "string" || entry.icon === "") {
      throw new Error(`${where}: anchor "${entry.anchor}" needs an "icon".`);
    }
    return { anchor: entry.anchor, icon: entry.icon, href: entry.href };
  });
}

type DocsJson = {
  name: string;
  redirects?: unknown;
  theme?: string;
  description?: string;
  favicon?: unknown;
  fonts?: unknown;
  appearance?: unknown;
  seo?: { metatags?: unknown };
  banner?: unknown;
  variables?: unknown;
  colors?: {
    primary?: string;
    light?: string;
    dark?: string;
  };
  background?: {
    color?: {
      light?: string;
      dark?: string;
    };
  };
  icons?: {
    library?: "lucide" | "fontawesome" | string;
  };
  styling?: {
    eyebrows?: "breadcrumbs" | "default" | string;
    [key: string]: unknown;
  };
  logo?: string | {
    light?: string;
    dark?: string;
    href?: string;
  };
  navbar?: {
    links?: Array<{ label?: string; href: string }>;
    primary?: {
      type: string;
      label?: string;
      href: string;
    };
  };
  footer?: {
    socials?: Record<string, string>;
    links?: unknown;
  };
  contextual?: {
    options?: string[];
  };
  navigation: {
    global?: {
      anchors?: unknown;
    };
  } & Record<string, unknown>;
};

export type ThemeCssVariables = {
  backgroundDark: string;
  backgroundLight: string;
  gray50: string;
  gray100: string;
  gray200: string;
  gray300: string;
  gray400: string;
  gray500: string;
  gray600: string;
  gray700: string;
  gray800: string;
  gray900: string;
  gray950: string;
};

export type FooterColumn = { header?: string; items: { label: string; href: string }[] };

export type Banner = {
  content: string;
  dismissible: boolean;
  type: "info" | "warning" | "critical";
  color?: { light?: string; dark?: string };
};

function plainObject(value: unknown, setting: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`docs.json "${setting}" must be an object.`);
  }
  return value as Record<string, unknown>;
}

function resolveFavicon(value: unknown): SiteConfigFavicon {
  if (value === undefined || typeof value === "string") return value;
  const pair = plainObject(value, "favicon");
  if (typeof pair.light !== "string" || typeof pair.dark !== "string") {
    throw new Error('docs.json "favicon" as an object needs both "light" and "dark" paths.');
  }
  return { light: pair.light, dark: pair.dark };
}

function resolveAppearance(value: unknown): SiteConfig["appearance"] {
  if (value === undefined) return { default: "system", strict: false };
  const raw = plainObject(value, "appearance");
  const mode = raw.default ?? "system";
  if (mode !== "system" && mode !== "light" && mode !== "dark") {
    throw new Error('docs.json "appearance.default" must be "system", "light" or "dark".');
  }
  if (raw.strict !== undefined && typeof raw.strict !== "boolean") {
    throw new Error('docs.json "appearance.strict" must be true or false.');
  }
  return { default: mode, strict: raw.strict === true };
}

function resolveMetatags(value: unknown): Record<string, string> {
  if (value === undefined) return {};
  const raw = plainObject(value, "seo.metatags");
  for (const [name, content] of Object.entries(raw)) {
    if (typeof content !== "string") throw new Error(`docs.json "seo.metatags.${name}" must be a string.`);
  }
  return raw as Record<string, string>;
}

const SOCIAL_KEYS = ["x", "website", "facebook", "youtube", "discord", "slack", "github", "linkedin", "instagram", "hacker-news", "medium", "telegram", "twitter", "x-twitter", "earth-americas", "bluesky", "threads", "reddit", "podcast"];

function resolveFooterSocials(value: unknown): Record<string, string> | undefined {
  if (value === undefined) return undefined;
  const raw = plainObject(value, "footer.socials");
  for (const [key, href] of Object.entries(raw)) {
    if (!SOCIAL_KEYS.includes(key)) {
      throw new Error(`docs.json "footer.socials.${key}" is not a supported platform. Use one of: ${SOCIAL_KEYS.join(", ")}.`);
    }
    if (typeof href !== "string") throw new Error(`docs.json "footer.socials.${key}" must be a URL string.`);
  }
  return raw as Record<string, string>;
}

function resolveFooterLinks(value: unknown): FooterColumn[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new Error('docs.json "footer.links" must be a list of columns.');
  if (value.length > 4) throw new Error('docs.json "footer.links" allows at most 4 columns.');
  return value.map((column, index) => {
    const where = `docs.json "footer.links[${index}]"`;
    const raw = plainObject(column, `footer.links[${index}]`);
    if (!Array.isArray(raw.items) || raw.items.length === 0) throw new Error(`${where} needs an "items" list.`);
    if (raw.header !== undefined && typeof raw.header !== "string") throw new Error(`${where} "header" must be a string.`);
    return {
      header: raw.header as string | undefined,
      items: raw.items.map((item: unknown) => {
        const entry = plainObject(item, `footer.links[${index}].items`);
        if (typeof entry.label !== "string" || typeof entry.href !== "string") {
          throw new Error(`${where} items need a "label" and an "href".`);
        }
        return { label: entry.label, href: entry.href };
      }),
    };
  });
}

function resolveBanner(value: unknown): Banner | undefined {
  if (value === undefined) return undefined;
  const raw = plainObject(value, "banner");
  if (typeof raw.content !== "string" || raw.content === "") throw new Error('docs.json "banner" needs a "content" string.');
  const type = raw.type ?? "info";
  if (type !== "info" && type !== "warning" && type !== "critical") {
    throw new Error('docs.json "banner.type" must be "info", "warning" or "critical".');
  }
  if (raw.dismissible !== undefined && typeof raw.dismissible !== "boolean") {
    throw new Error('docs.json "banner.dismissible" must be true or false.');
  }
  let color: Banner["color"];
  if (raw.color !== undefined) {
    const pair = plainObject(raw.color, "banner.color");
    for (const mode of ["light", "dark"] as const) {
      if (pair[mode] !== undefined && (typeof pair[mode] !== "string" || !/^#[0-9a-fA-F]{3,8}$/.test(pair[mode] as string))) {
        throw new Error(`docs.json "banner.color.${mode}" must be a hex colour like #1d4ed8.`);
      }
    }
    color = { light: pair.light as string | undefined, dark: pair.dark as string | undefined };
  }
  return { content: raw.content, dismissible: raw.dismissible === true, type, color };
}

function resolveVariables(value: unknown): Record<string, string> {
  if (value === undefined) return {};
  const raw = plainObject(value, "variables");
  return Object.fromEntries(
    Object.entries(raw).map(([name, content]) => {
      if (!/^[\w.-]+$/.test(name)) throw new Error(`docs.json variable name "${name}" may only use letters, numbers, _, . and -.`);
      if (typeof content !== "string" && typeof content !== "number") {
        throw new Error(`docs.json variable "${name}" must be a string or a number.`);
      }
      return [name, String(content)];
    })
  );
}

type SiteConfigFavicon = string | { light: string; dark: string } | undefined;

export type SiteConfig = {
  name: string;
  theme: DocsTheme;
  description?: string;
  favicon?: string | { light: string; dark: string };
  fonts: Fonts | null;
  appearance: { default: "system" | "light" | "dark"; strict: boolean };
  metatags: Record<string, string>;
  banner?: Banner;
  variables: Record<string, string>;
  githubUrl?: string;
  colors: {
    primaryRgb: string;
    lightRgb: string;
    darkRgb: string;
  };
  cssVariables: ThemeCssVariables;
  logo?: {
    light?: string;
    dark?: string;
    href?: string;
  };
  primaryButton?: {
    label: string;
    href: string;
  };
  navbarLinks: Array<{ label: string; href: string }>;
  anchors: AnchorItem[];
  footer?: {
    socials?: Record<string, string>;
    links?: FooterColumn[];
  };
  icons?: {
    library?: "lucide" | "fontawesome" | string;
  };
  styling?: {
    eyebrows?: "breadcrumbs" | "default" | string;
  };
  contextualOptions: ContextualOption[];
  customCss?: string;
};

export type NavPage = {
  /** content-relative id, no extension, e.g. "concepts/execution-modes" */
  id: string;
  slug: string[];
  title: string;
  tag?: string;
  method?: string;
  deprecated?: boolean;
};

export type NavGroup = {
  group: string;
  icon?: string;
  tag?: string;
  expanded?: boolean;
  root?: NavPage;
  items: Array<NavPage | NavGroup>;
  pages: NavPage[];
};

export type NavTab = {
  tab: string;
  groups: NavGroup[];
};

export type FlatPage = NavPage & {
  tab: string;
  group: string;
  groupPath: string[];
  description?: string;
};

function idToSlug(id: string): string[] {
  return id.split("/");
}

function slugKey(slug?: string[]): string {
  if (!slug || slug.length === 0) return "index";
  return slug.join("/");
}

export const CONTEXTUAL_OPTIONS = ["copy", "view", "chatgpt", "claude", "perplexity"] as const;
export type ContextualOption = (typeof CONTEXTUAL_OPTIONS)[number];

const warnedOptions = new Set<string>();

function resolveContextualOptions(options: string[] | undefined): ContextualOption[] {
  const supported: ContextualOption[] = [];
  for (const option of options ?? []) {
    const match = CONTEXTUAL_OPTIONS.find((candidate) => candidate === option);
    if (match) {
      supported.push(match);
    } else if (!warnedOptions.has(option)) {
      warnedOptions.add(option);
      console.warn(
        `Warning: contextual option "${option}" is not supported by this renderer and is not shown. Supported: ${CONTEXTUAL_OPTIONS.join(", ")}.`
      );
    }
  }
  return supported;
}

export const SUPPORTED_THEMES = ["luma", "sequoia", "mint"] as const;
export type DocsTheme = (typeof SUPPORTED_THEMES)[number];
const MINTLIFY_THEMES = ["mint", "maple", "palm", "willow", "linden", "almond", "aspen", "sequoia", "luma"];

function resolveTheme(theme: string | undefined): DocsTheme {
  if (theme === undefined) {
    throw new Error(
      `docs.json has no "theme". Set it to one of: ${SUPPORTED_THEMES.join(", ")}.`
    );
  }
  const match = SUPPORTED_THEMES.find((t) => t === theme);
  if (!match) {
    const known = MINTLIFY_THEMES.some((t) => t === theme);
    throw new Error(
      `docs.json theme "${theme}" ${known ? "is a Mintlify theme this renderer does not support yet" : "is not a theme"}. Use one of: ${SUPPORTED_THEMES.join(", ")}.`
    );
  }
  return match;
}

function requireColor(field: string, value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const rgb = hexToRgb(value);
  if (rgb === null) {
    throw new Error(
      `docs.json ${field} "${value}" is not a colour. Use #rgb, #rrggbb or rgb(r, g, b).`
    );
  }
  return rgb;
}

const NEUTRAL_SCALE: Record<keyof Omit<ThemeCssVariables, "backgroundDark" | "backgroundLight">, number> = {
  gray50: 250,
  gray100: 245,
  gray200: 229,
  gray300: 212,
  gray400: 163,
  gray500: 115,
  gray600: 82,
  gray700: 64,
  gray800: 38,
  gray900: 23,
  gray950: 10,
};

/**
 * Mintlify's gray scale for the `mint` and `sequoia` themes: each step is
 * Tailwind's neutral value mixed 3% toward the primary colour in sRGB,
 * rounded per channel. Must stay in step with the values Mintlify itself
 * emits, or text and borders drift in tint from the reference site.
 */
function primaryTintedGrays(primaryRgb: string): Omit<ThemeCssVariables, "backgroundDark" | "backgroundLight"> {
  const primary = primaryRgb.split(" ").map(Number);
  const entries = Object.entries(NEUTRAL_SCALE).map(
    ([key, base]): [string, string] => [
      key,
      primary.map((channel) => Math.round(base + (channel - base) * 0.03)).join(" "),
    ]
  );
  return Object.fromEntries(entries) as Omit<ThemeCssVariables, "backgroundDark" | "backgroundLight">;
}

const MINT_DARK_BACKGROUNDS: ReadonlyArray<{ hue: number; rgb: [number, number, number] }> = [
  { hue: 0.7, rgb: [14, 11, 14] },
  { hue: 149.2, rgb: [9, 13, 13] },
  { hue: 170, rgb: [9, 13, 13] },
  { hue: 237.3, rgb: [9, 12, 15] },
  { hue: 290.4, rgb: [11, 10, 15] },
  { hue: 360.7, rgb: [14, 11, 14] },
];

function oklabHue(rgb: number[]): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = rgb.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360;
}

/**
 * Dark page background for the `mint` theme, picked from the primary colour's
 * hue. Mintlify's rule is not published; the anchors above are values
 * measured on hosted Mintlify sites (exact for green, blue and pink, with
 * purple taken from a `sequoia` site), and hues between anchors are blended
 * linearly. Projects that need an exact colour set `background.color.dark`.
 */
function mintDarkBackground(primaryRgb: string): string {
  const hue = oklabHue(primaryRgb.split(" ").map(Number));
  const upper = MINT_DARK_BACKGROUNDS.findIndex((anchor) => anchor.hue >= hue);
  const hi = MINT_DARK_BACKGROUNDS[upper];
  const lo = MINT_DARK_BACKGROUNDS[upper - 1] ?? hi;
  const t = hi.hue === lo.hue ? 0 : (hue - lo.hue) / (hi.hue - lo.hue);
  return lo.rgb.map((channel, i) => Math.round(channel + (hi.rgb[i] - channel) * t)).join(" ");
}

function hexToRgb(color?: string): string | null {
  if (!color) return null;
  const c = color.trim();
  if (c.startsWith("#")) {
    const hex = c.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      return `${r} ${g} ${b}`;
    }
    if (hex.length === 6) {
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      return `${r} ${g} ${b}`;
    }
  }
  const rgbMatch = /rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i.exec(c);
  if (rgbMatch) {
    return `${rgbMatch[1]} ${rgbMatch[2]} ${rgbMatch[3]}`;
  }
  return null;
}

function readCustomCss(): string | undefined {
  const stylePath = path.join(CONTENT_DIR, "style.css");
  if (fs.existsSync(stylePath)) {
    return fs.readFileSync(stylePath, "utf-8");
  }
  const customPath = path.join(CONTENT_DIR, "custom.css");
  if (fs.existsSync(customPath)) {
    return fs.readFileSync(customPath, "utf-8");
  }
  return undefined;
}

let docsJsonCache: DocsJson | null = null;

function readDocsJson(): DocsJson {
  if (process.env.NODE_ENV === "production" && docsJsonCache) return docsJsonCache;
  docsJsonCache = loadDocsJson(CONTENT_DIR) as DocsJson;
  return docsJsonCache;
}

/** The pages generated from API specifications, by page id. */
export function getGeneratedPages(): Map<string, { source: string; hidden?: boolean }> {
  return generatedPages(readDocsJson());
}

/** The MDX source of page `id`: its generated source, or its .mdx file; null when neither exists. */
export function readPageSource(id: string): string | null {
  const generated = getGeneratedPages().get(id);
  if (generated) return generated.source;
  try {
    return fs.readFileSync(path.join(CONTENT_DIR, `${id}.mdx`), "utf-8");
  } catch {
    return null;
  }
}

type NavVariant = {
  label: string;
  tabs: NavTab[];
  flatPages: FlatPage[];
  hiddenPages: FlatPage[];
  byId: Map<string, FlatPage>;
};

let cached: {
  kind: NavigationKind | null;
  variants: NavVariant[];
  defaultIndex: number;
  owner: Map<string, number>;
  site: SiteConfig;
} | null = null;

function build() {
  if (process.env.NODE_ENV === "production" && cached) return cached;

  const docsJson = readDocsJson();
  const theme = resolveTheme(docsJson.theme);

  const primaryRgb = requireColor("colors.primary", docsJson.colors?.primary);
  if (primaryRgb === undefined) {
    throw new Error(
      `docs.json has no colors.primary. Add it, e.g. "colors": { "primary": "#16A34A" }.`
    );
  }
  const lightRgb = requireColor("colors.light", docsJson.colors?.light) ?? primaryRgb;
  const darkRgb = requireColor("colors.dark", docsJson.colors?.dark) ?? primaryRgb;

  const backgroundLight = requireColor("background.color.light", docsJson.background?.color?.light) ?? "255 255 255";
  const explicitBackgroundDark = requireColor("background.color.dark", docsJson.background?.color?.dark);

  const cssVariables: ThemeCssVariables =
    theme === "sequoia"
      ? {
          backgroundDark: explicitBackgroundDark ?? "11 10 15",
          backgroundLight,
          ...primaryTintedGrays(primaryRgb),
        }
      : theme === "mint"
      ? {
          backgroundDark: explicitBackgroundDark ?? mintDarkBackground(primaryRgb),
          backgroundLight,
          ...primaryTintedGrays(primaryRgb),
        }
      : {
          backgroundDark: explicitBackgroundDark ?? "14 13 15",
          backgroundLight,
          gray50: "250 246 243",
          gray100: "245 241 239",
          gray200: "229 225 223",
          gray300: "213 209 207",
          gray400: "165 161 159",
          gray500: "119 115 113",
          gray600: "87 83 81",
          gray700: "69 65 63",
          gray800: "44 40 38",
          gray900: "30 26 23",
          gray950: "17 13 11",
        };

  let logoObj: { light?: string; dark?: string } | undefined;
  if (typeof docsJson.logo === "string") {
    logoObj = { light: docsJson.logo, dark: docsJson.logo };
  } else if (docsJson.logo) {
    logoObj = docsJson.logo;
  }

  let primaryButtonObj: { label: string; href: string } | undefined;
  if (docsJson.navbar?.primary?.type === "button") {
    const { label, href } = docsJson.navbar.primary;
    if (!label || !href) {
      throw new Error(
        `docs.json navbar.primary of type "button" needs both "label" and "href".`
      );
    }
    primaryButtonObj = { label, href };
  }

  const site: SiteConfig = {
    name: docsJson.name,
    theme,
    description: docsJson.description,
    favicon: resolveFavicon(docsJson.favicon),
    fonts: resolveFonts(docsJson.fonts).fonts,
    appearance: resolveAppearance(docsJson.appearance),
    metatags: resolveMetatags(docsJson.seo?.metatags),
    banner: resolveBanner(docsJson.banner),
    variables: resolveVariables(docsJson.variables),
    githubUrl:
      docsJson.navbar?.primary?.type === "github"
        ? docsJson.navbar.primary.href
        : undefined,
    colors: {
      primaryRgb,
      lightRgb,
      darkRgb,
    },
    cssVariables,
    logo: logoObj,
    primaryButton: primaryButtonObj,
    navbarLinks: (docsJson.navbar?.links ?? []).map((link) => {
      if (!link.label || !link.href) {
        throw new Error(
          `Every docs.json navbar.links entry needs "label" and "href". Fix the entry: ${JSON.stringify(link)}.`
        );
      }
      return { label: link.label, href: link.href };
    }),
    anchors: resolveAnchors(docsJson.navigation?.global?.anchors),
    footer: docsJson.footer ? { socials: resolveFooterSocials(docsJson.footer.socials), links: resolveFooterLinks(docsJson.footer.links) } : undefined,
    icons: docsJson.icons,
    styling: docsJson.styling,
    contextualOptions: resolveContextualOptions(docsJson.contextual?.options),
    customCss: readCustomCss(),
  };

  const normalized = normalizeNavigation(docsJson.navigation, docsJson.name);
  for (const note of normalized.notes) console.warn(`Warning: ${note}`);

  const owner = new Map<string, number>();
  const variants: NavVariant[] = normalized.variants.map((variant, variantIndex) => {
    const flatPages: FlatPage[] = [];
    const hiddenPages: FlatPage[] = [];
    const pageFor = (id: string, tabName: string, groupPath: string[]): NavPage | null => {
      const earlier = owner.get(id);
      if (earlier !== undefined && earlier !== variantIndex) {
        throw new Error(
          `docs.json lists page "${id}" under both "${normalized.variants[earlier].label}" and "${variant.label}". Give each ${normalized.kind ?? "variant"} its own pages.`
        );
      }
      owner.set(id, variantIndex);
      const generated = generatedPages(docsJson).get(id);
      let source: string;
      if (generated) {
        source = generated.source;
      } else {
        try {
          source = fs.readFileSync(path.join(CONTENT_DIR, `${id}.mdx`), "utf-8");
        } catch {
          throw new Error(`docs.json lists "${id}" but ${id}.mdx does not exist.`);
        }
      }
      const frontmatter = parseFrontmatter(source);
      const label = frontmatter.sidebarTitle ?? frontmatter.title;
      if (label === undefined) {
        throw new Error(`${id}.mdx has no "title" in its frontmatter. Add one, for example: title: "Page title".`);
      }
      const page: NavPage = {
        id,
        slug: idToSlug(id),
        title: label,
        tag: frontmatter.tag,
        method: frontmatter.apiMethod,
        deprecated: frontmatter.deprecated,
      };
      const entry: FlatPage = {
        ...page,
        tab: tabName,
        group: groupPath[groupPath.length - 1],
        groupPath,
        description: frontmatter.description,
      };
      if (generated?.hidden) {
        hiddenPages.push(entry);
        return null;
      }
      flatPages.push(entry);
      return page;
    };

    const buildGroup = (raw: NormalizedGroup, tabName: string, parents: string[]): NavGroup => {
      const trail = [...parents, raw.group];
      const root = raw.root === undefined ? undefined : (pageFor(raw.root, tabName, trail) ?? undefined);
      const items: Array<NavPage | NavGroup> = [];
      for (const item of raw.items) {
        if (typeof item === "string") {
          const page = pageFor(item, tabName, trail);
          if (page) items.push(page);
        } else {
          const child = buildGroup(item, tabName, trail);
          if (child.pages.length > 0) items.push(child);
        }
      }
      const pages = [...(root ? [root] : []), ...items.flatMap((item) => ("group" in item ? item.pages : [item]))];
      return { group: raw.group, icon: raw.icon, tag: raw.tag, expanded: raw.expanded, root, items, pages };
    };

    const tabs: NavTab[] = variant.tabs.map((tab) => ({
      tab: tab.tab,
      groups: tab.groups.map((group) => buildGroup(group, tab.tab, [])).filter((group) => group.pages.length > 0),
    }));
    return {
      label: variant.label,
      tabs,
      flatPages,
      hiddenPages,
      byId: new Map([...flatPages, ...hiddenPages].map((p) => [p.id, p])),
    };
  });

  cached = { kind: normalized.kind, variants, defaultIndex: normalized.defaultIndex, owner, site };
  return cached;
}

export function getSiteConfig(): SiteConfig {
  return build().site;
}

/** Live GitHub star count for the repo linked in docs.json's navbar.
 * Returns null only when no GitHub link is configured; every failure
 * (malformed URL, network, non-2xx status, unexpected body) throws. Public,
 * unauthenticated endpoint, cached for an hour. */
export async function getGithubStars(url: string | undefined): Promise<number | null> {
  if (!url) return null;
  const match = /github\.com\/([^/]+)\/([^/]+)/.exec(url);
  if (!match) {
    throw new Error(
      `docs.json navbar.primary href "${url}" is not a github.com/<owner>/<repo> URL. Fix the href.`
    );
  }

  const repo = `${match[1]}/${match[2]}`;
  let res: Response;
  try {
    res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
    });
  } catch (err) {
    throw new Error(
      `Could not reach api.github.com for the star count of ${repo} (${err instanceof Error ? err.message : String(err)}). Check the network and rebuild.`
    );
  }
  if (!res.ok) {
    throw new Error(
      `GitHub returned HTTP ${res.status} for ${repo}. Check that the repo exists and is public, then rebuild; HTTP 403 means rate limited.`
    );
  }
  const data = (await res.json()) as { stargazers_count?: unknown };
  if (typeof data.stargazers_count !== "number") {
    throw new Error(`GitHub's response for ${repo} has no stargazers_count number. Rebuild later.`);
  }
  return data.stargazers_count;
}


function ownerIndex(slug: string[] | undefined): number {
  const key = slugKey(slug);
  const index = build().owner.get(key);
  if (index === undefined) {
    throw new Error(`Page "${key}" is not listed in docs.json navigation. Add it to a group, or remove its file.`);
  }
  return index;
}

export function isListedPage(slug: string[] | undefined): boolean {
  return build().owner.has(slugKey(slug));
}

function variantFor(slug: string[] | undefined): NavVariant {
  return build().variants[ownerIndex(slug)];
}

export function getTabs(slug?: string[]): NavTab[] {
  return variantFor(slug).tabs;
}

/** First page of the group a given page belongs to — used to make the
 * breadcrumb label above each page's H1 a real link, not just text. */
export function findGroupFirstPage(
  tabName: string,
  groupName: string,
  slug?: string[]
): NavPage | undefined {
  const tab = getTabs(slug).find((t) => t.tab === tabName);
  const find = (groups: NavGroup[]): NavGroup | undefined => {
    for (const group of groups) {
      if (group.group === groupName) return group;
      const nested = find(group.items.filter((item): item is NavGroup => "group" in item));
      if (nested) return nested;
    }
    return undefined;
  };
  const group = tab ? find(tab.groups) : undefined;
  return group?.root ?? group?.pages[0];
}

/** Prev/next page for footer pagination, scoped to the current tab only —
 * switching tabs swaps the entire sidebar tree, so paginating across tabs
 * would silently jump into an unrelated nav tree. */
export function findAdjacentPages(slug: string[] | undefined): { prev?: FlatPage; next?: FlatPage } {
  const { flatPages } = variantFor(slug);
  const key = slugKey(slug);
  const idx = flatPages.findIndex((p) => p.id === key || slugKey(p.slug) === key);
  if (idx === -1) return {};
  const current = flatPages[idx];
  const prev = flatPages[idx - 1];
  const next = flatPages[idx + 1];
  return {
    prev: prev && prev.tab === current.tab ? prev : undefined,
    next: next && next.tab === current.tab ? next : undefined,
  };
}

/** Pages of the language, version or product that the given page belongs to. */
export function getFlatPages(slug?: string[]): FlatPage[] {
  return variantFor(slug).flatPages;
}

/** Pages of the variant docs.json marks as default (or the first one). */
export function getDefaultFlatPages(): FlatPage[] {
  const { variants, defaultIndex } = build();
  return variants[defaultIndex].flatPages;
}

/** Pages of every language, version and product. */
export function getAllFlatPages(): FlatPage[] {
  return build().variants.flatMap((variant) => variant.flatPages);
}

/** The tab that owns the given slug — drives "switching tabs swaps the
 * entire sidebar tree" behavior confirmed in design-audit.md. */
export function findTabForSlug(slug: string[] | undefined): NavTab | undefined {
  const { tabs, byId } = variantFor(slug);
  const page = byId.get(slugKey(slug));
  if (!page) throw new Error(`Page "${slugKey(slug)}" is not listed in docs.json navigation.`);
  return tabs.find((t) => t.tab === page.tab);
}

export function findPageMeta(slug: string[] | undefined): FlatPage | undefined {
  return variantFor(slug).byId.get(slugKey(slug));
}

export type Switcher = {
  kind: NavigationKind;
  current: number;
  options: { label: string; href: string }[];
};

/** The language, version or product choices, or null when docs.json has none.
 * Each option links to the first page of that choice. */
export function getSwitcher(slug: string[] | undefined): Switcher | null {
  const { kind, variants } = build();
  if (kind === null) return null;
  return {
    kind,
    current: ownerIndex(slug),
    options: variants.map((variant) => ({
      label: variant.label,
      href: "/" + variant.flatPages[0].slug.join("/"),
    })),
  };
}

/** Feeds generateStaticParams — every page docs.json knows about, plus the
 * root when "index" is one of them. Content is fully known at build time so
 * everything is prerendered. Root uses an empty array (the documented
 * convention for prerendering the base route of an optional catch-all
 * segment), not `undefined`. */
export function allSlugs(): { slug: string[] }[] {
  const flat = getAllFlatPages();
  const pages = [...flat, ...build().variants.flatMap((variant) => variant.hiddenPages)].map((p) => ({ slug: p.slug }));
  const redirects = getSiteRedirects().exact.map((r) => ({ slug: r.slug }));
  const listed = flat.some((p) => p.id === "index");
  if (!listed && readPageSource("index") !== null) {
    throw new Error('index.mdx exists but docs.json navigation does not list "index". Add it to a group, or remove the file.');
  }
  return [...(listed ? [{ slug: [] }] : []), ...pages, ...redirects];
}

export function getSiteRedirects(): Redirects {
  const hidden = build().variants.flatMap((variant) => variant.hiddenPages);
  return getRedirects(readDocsJson(), new Set([...getAllFlatPages(), ...hidden].map((p) => p.id)));
}

export function findRedirect(slug: string[] | undefined): Redirect | undefined {
  const key = slugKey(slug);
  return getSiteRedirects().exact.find((r) => r.slug.join("/") === key);
}

export function getPatternRedirects(): RedirectPattern[] {
  return getSiteRedirects().patterns;
}
