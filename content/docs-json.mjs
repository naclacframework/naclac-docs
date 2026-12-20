// Loads a project's docs.json for both the renderer and the CLI: resolves
// `$ref` files, applies `variables` to content, and classifies every setting
// as supported, warned about (ignored without harm) or rejected (ignoring it
// would render the site wrongly).

import fs from "node:fs";
import path from "node:path";
import { resolveFonts } from "./fonts.mjs";
import { expandOpenApi } from "./openapi-nav.mjs";

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readJsonFile(file, where) {
  let text;
  try {
    text = fs.readFileSync(file, "utf-8");
  } catch {
    throw new Error(`${where}: "${path.basename(file)}" does not exist.`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${path.basename(file)} is not valid JSON: ${error.message}`);
  }
}

function resolveRefs(value, dir, root, stack, where) {
  if (Array.isArray(value)) {
    return value.map((item, index) => resolveRefs(item, dir, root, stack, `${where}[${index}]`));
  }
  if (!isObject(value)) return value;

  const { $ref, ...siblings } = value;
  const resolvedSiblings = Object.fromEntries(
    Object.entries(siblings).map(([key, item]) => [key, resolveRefs(item, dir, root, stack, `${where}.${key}`)])
  );
  if ($ref === undefined) return resolvedSiblings;
  if (typeof $ref !== "string") throw new Error(`${where}: "$ref" must be a file path.`);

  const target = path.resolve(dir, $ref);
  if (target !== root && !target.startsWith(root + path.sep)) {
    throw new Error(`${where}: "$ref" "${$ref}" points outside the docs folder.`);
  }
  if (stack.includes(target)) {
    throw new Error(`${where}: "$ref" "${$ref}" is circular: ${[...stack, target].map((f) => path.basename(f)).join(" -> ")}.`);
  }
  const loaded = resolveRefs(readJsonFile(target, `${where} "$ref"`), path.dirname(target), root, [...stack, target], where);
  return isObject(loaded) ? { ...loaded, ...resolvedSiblings } : loaded;
}

/** Reads docs.json from `contentDir` with every `$ref` resolved. Throws when it is missing, legacy or malformed. */
export function loadDocsJson(contentDir) {
  const root = path.resolve(contentDir);
  const file = path.join(root, "docs.json");
  if (!fs.existsSync(file)) {
    const legacy = fs.existsSync(path.join(root, "mint.json"));
    throw new Error(
      legacy
        ? "Found mint.json, Mintlify's legacy config. Migrate it to docs.json; this renderer reads only docs.json."
        : `No docs.json in ${root}. Create one with at least "theme", "name", "colors" and "navigation".`
    );
  }
  const config = resolveRefs(readJsonFile(file, "docs.json"), root, root, [file], "docs.json");
  if (!isObject(config)) throw new Error("docs.json must contain an object.");
  if (isObject(config.navigation)) {
    const expanded = expandOpenApi(config.navigation, root);
    config.navigation = expanded.navigation;
    generated.set(config, expanded.pages);
  }
  return config;
}

const generated = new WeakMap();

/** The pages generated from API specifications for a config returned by `loadDocsJson`: a Map from page id to `{ source }`. */
export function generatedPages(config) {
  return generated.get(config) ?? new Map();
}

/** Replaces `{{name}}` with the value of the global variable `name`, outside the frontmatter. Unknown names are left as written. */
export function applyVariables(source, variables) {
  if (!isObject(variables) || Object.keys(variables).length === 0) return source;
  const frontmatter = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(source);
  const head = frontmatter ? frontmatter[0] : "";
  const body = source.slice(head.length).replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (whole, name) =>
    Object.hasOwn(variables, name) ? String(variables[name]) : whole
  );
  return head + body;
}

const KNOWN_TOP_LEVEL = [
  "$schema",
  "theme",
  "version",
  "themeVersion",
  "name",
  "colors",
  "navigation",
  "description",
  "logo",
  "favicon",
  "appearance",
  "fonts",
  "icons",
  "background",
  "styling",
  "thumbnails",
  "navbar",
  "footer",
  "banner",
  "interaction",
  "contextual",
  "redirects",
  "variables",
  "packages",
  "metadata",
  "errors",
  "api",
  "markdown",
  "seo",
  "search",
  "integrations",
];

const WARNED = [
  ["version", "the theme version is ignored; the renderer draws one layout per theme"],
  ["themeVersion", "the theme version is ignored; the renderer draws one layout per theme"],
  ["background.decoration", "background decorations (gradient, grid, windows) are not drawn"],
  ["background.image", "the background image is not drawn"],
  ["styling.latex", "LaTeX stylesheets always load when a page uses math"],
  ["styling.codeblocks", "the code block theme is fixed"],
  ["thumbnails", "social preview thumbnails are not generated"],
  ["interaction", "navigation groups use the theme's click behaviour"],
  ["contextual.display", "the contextual menu is always shown as a menu"],
  ["errors", "the 404 page is not customised"],
  ["metadata", "page timestamps are not shown"],
  ["markdown", "Markdown export options for agents are not applied"],
  ["search", "the search prompt option is not applied"],
  ["integrations", "analytics, chat and privacy integrations are not loaded"],
  ["packages", "npm package imports are not enabled yet; pages importing packages fail"],
  ["seo.indexing", "the indexing mode is not applied"],
  ["seo.organization", "organization structured data is not added"],
  ["seo.paths", "path based SEO settings are not applied"],
  ["seo.trailingSlash", "trailing slash handling is not applied"],
  ["navigation.directory", "directory pages for groups are not generated"],
  ["api.playground", "the API playground is not available"],
  ["api.params", "API parameter display settings are not applied"],
  ["api.optional", "API optional parameter settings are not applied"],
  ["api.url", "API base URL settings are not applied"],
  ["api.examples", "API example settings are not applied"],
  ["api.mdx", "API authentication settings for MDX pages are not applied"],
];

const REJECTED = [
  ["api.openapi", "OpenAPI specs are not supported yet, so the API pages they define would be missing"],
  ["api.asyncapi", "AsyncAPI specs are not supported yet, so the pages they define would be missing"],
];

function has(config, dotted) {
  let node = config;
  for (const key of dotted.split(".")) {
    if (!isObject(node) || !Object.hasOwn(node, key)) return false;
    node = node[key];
  }
  return true;
}

function mentionsSpec(node) {
  if (Array.isArray(node)) return node.some(mentionsSpec);
  if (!isObject(node)) return false;
  return Object.entries(node).some(([key, value]) => key === "openapi" || key === "asyncapi" || mentionsSpec(value));
}

/** Returns `{ warnings, errors }`: settings that are ignored without harm, and settings whose being ignored would render the site wrongly. */
export function checkSettings(config) {
  const warnings = [];
  const errors = [];
  for (const key of Object.keys(config)) {
    if (!KNOWN_TOP_LEVEL.includes(key)) {
      errors.push(`docs.json has an unknown setting "${key}". Check the spelling against Mintlify's docs.json reference.`);
    }
  }
  for (const [setting, reason] of REJECTED) {
    if (has(config, setting)) errors.push(`docs.json "${setting}" is not supported yet: ${reason}.`);
  }
  if (mentionsSpec(config.navigation)) {
    errors.push('docs.json navigation uses "openapi" or "asyncapi" somewhere they are not supported, so those pages would be missing.');
  }
  for (const [setting, reason] of WARNED) {
    if (has(config, setting)) warnings.push(`docs.json "${setting}" is ignored: ${reason}.`);
  }
  try {
    warnings.push(...resolveFonts(config.fonts).warnings);
  } catch (error) {
    errors.push(error.message);
  }
  return { warnings, errors };
}
