// The docs.json `fonts` setting: validation into a heading font and a body
// font, and the CSS and Google Fonts URL that load them. Shared by the
// renderer layout and the CLI so both agree on what a configuration means.

const FONT_KEYS = ["family", "weight", "source", "format"];
const FORMATS = ["woff", "woff2"];
const FAMILY = /^[A-Za-z0-9][A-Za-z0-9 _-]*$/;
const SOURCE_URL = /^https?:\/\/[^\s"'\\()<>]+$/;
const SOURCE_PATH = /^\/[^\s"'\\()<>:]+$/;
const DEFAULT_BODY_WEIGHT = 400;
const DEFAULT_HEADING_WEIGHT = 700;
const BOLD_WEIGHT = 700;
const HEADINGS = "h1,h2,h3,h4,h5,h6";

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readFont(raw, where, warnings) {
  if (!isObject(raw)) throw new Error(`${where} must be an object.`);
  for (const key of Object.keys(raw)) {
    if (!FONT_KEYS.includes(key)) throw new Error(`${where} has an unknown setting "${key}".`);
  }
  if (typeof raw.family !== "string" || !FAMILY.test(raw.family)) {
    throw new Error(`${where} needs a "family" name made of letters, digits, spaces, "-" and "_".`);
  }
  if (raw.weight !== undefined && !(typeof raw.weight === "number" && raw.weight >= 1 && raw.weight <= 1000)) {
    throw new Error(`${where}.weight must be a number from 1 to 1000.`);
  }
  if (raw.source === undefined) {
    if (raw.format !== undefined) warnings.push(`${where}.format is ignored without a "source".`);
    return { family: raw.family, weight: raw.weight };
  }
  if (typeof raw.source !== "string" || !(SOURCE_URL.test(raw.source) || SOURCE_PATH.test(raw.source))) {
    throw new Error(`${where}.source must be an http(s) URL or a path starting with "/" and without spaces or quotes.`);
  }
  if (!FORMATS.includes(raw.format)) throw new Error(`${where}.format must be "woff" or "woff2" when a "source" is set.`);
  return { family: raw.family, weight: raw.weight, source: raw.source, format: raw.format };
}

/**
 * Returns `{ fonts, warnings }`. `fonts` is null when docs.json sets none,
 * otherwise `{ heading, body }` where either is a `{ family, weight?, source?,
 * format? }` object or undefined (the theme font stays). A top-level `family`
 * applies to both, as in Mintlify. Throws when the setting is malformed.
 */
export function resolveFonts(raw) {
  const warnings = [];
  if (raw === undefined) return { fonts: null, warnings };
  if (!isObject(raw)) throw new Error('docs.json "fonts" must be an object.');
  for (const key of Object.keys(raw)) {
    if (![...FONT_KEYS, "heading", "body"].includes(key)) throw new Error(`docs.json "fonts" has an unknown setting "${key}".`);
  }

  if (raw.family !== undefined) {
    if (raw.heading !== undefined || raw.body !== undefined) {
      warnings.push('docs.json "fonts" sets "family", so "heading" and "body" are ignored.');
    }
    const font = readFont(
      Object.fromEntries(FONT_KEYS.filter((key) => raw[key] !== undefined).map((key) => [key, raw[key]])),
      'docs.json "fonts"',
      warnings
    );
    return { fonts: { heading: font, body: font }, warnings };
  }

  const loose = FONT_KEYS.filter((key) => raw[key] !== undefined);
  if (loose.length > 0) throw new Error(`docs.json "fonts" sets ${loose.map((key) => `"${key}"`).join(", ")} without a "family".`);
  const heading = raw.heading === undefined ? undefined : readFont(raw.heading, 'docs.json "fonts.heading"', warnings);
  const body = raw.body === undefined ? undefined : readFont(raw.body, 'docs.json "fonts.body"', warnings);
  if (!heading && !body) throw new Error('docs.json "fonts" sets no font: use "family", or "heading" and/or "body".');
  return { fonts: { heading, body }, warnings };
}

function uniqueFonts(fonts) {
  const seen = new Map();
  for (const font of [fonts.heading, fonts.body]) {
    if (font) seen.set(`${font.family}|${font.weight ?? ""}|${font.source ?? ""}`, font);
  }
  return [...seen.values()];
}

/** The local files (paths starting with "/") the fonts load, relative to the project root. */
export function localFontPaths(fonts) {
  return uniqueFonts(fonts)
    .map((font) => font.source)
    .filter((source) => source !== undefined && source.startsWith("/"));
}

/**
 * The Google Fonts stylesheet URL for the fonts that have no `source`, or null
 * when there are none. Body fonts load the configured weight (400 by default)
 * and bold; heading fonts load the configured weight (700 by default).
 */
export function googleFontsUrl(fonts) {
  const weights = new Map();
  const add = (font, list) => {
    if (!font || font.source !== undefined) return;
    const set = weights.get(font.family) ?? new Set();
    for (const weight of list) set.add(weight);
    weights.set(font.family, set);
  };
  add(fonts.body, [fonts.body?.weight ?? DEFAULT_BODY_WEIGHT, BOLD_WEIGHT]);
  add(fonts.heading, fonts.heading === fonts.body ? [BOLD_WEIGHT] : [fonts.heading?.weight ?? DEFAULT_HEADING_WEIGHT]);
  if (weights.size === 0) return null;
  const families = [...weights.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([family, set]) => `family=${family.replace(/ /g, "+")}:wght@${[...set].sort((a, b) => a - b).join(";")}`);
  return `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
}

function stack(family) {
  return `"${family}",var(--font-inter),ui-sans-serif,system-ui,sans-serif`;
}

/** The CSS that declares the fonts with a `source` and points the theme's font variable and headings at the configured families. */
export function fontStyles(fonts) {
  const rules = [];
  for (const font of uniqueFonts(fonts)) {
    if (font.source === undefined) continue;
    rules.push(
      `@font-face{font-family:"${font.family}";src:url("${font.source}") format("${font.format}");font-weight:${font.weight ?? DEFAULT_BODY_WEIGHT};font-display:swap}`
    );
  }
  if (fonts.body) rules.push(`:root:root{--font-sans:${stack(fonts.body.family)}}`);
  if (fonts.heading) {
    rules.push(
      `${HEADINGS.split(",").map((tag) => `:root:root ${tag}`).join(",")}{font-family:${stack(fonts.heading.family)}}`
    );
  }
  return rules.join("\n");
}
