// Reads OpenAPI documents and turns them into the pages docs.json's
// `openapi` navigation setting promises: one page per operation, grouped by
// tag, with the ids, titles and navigation entries Mintlify derives from the
// document. Shared by the renderer and the CLI; every unsupported input throws
// instead of being skipped.

import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { parse as parseYaml } from "yaml";

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const DEFAULT_DIRECTORY = "api-reference";
const UNTAGGED_GROUP = "API Reference";

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** The file name under which the CLI stores the downloaded specification at `url`. */
export function specCacheName(url) {
  return `${createHash("sha256").update(url).digest("hex")}.txt`;
}

/** Thrown when a specification URL has not been downloaded into the cache the CLI prepares. */
export class SpecUrlNotFetched extends Error {
  constructor(url, where) {
    super(`${where}: the specification URL "${url}" was not downloaded. Build and preview with the naclac-docs CLI, which downloads URL specifications first.`);
    this.url = url;
  }
}

/**
 * Reads the OpenAPI 3.x document at `file` (a path inside the project, with or
 * without a leading "/"). Throws when it is missing, unreadable, not 3.x, or
 * not JSON/YAML.
 */
export function readSpec(contentDir, file, where) {
  const doc = readDocument(contentDir, file, where);
  if (typeof doc.swagger === "string") {
    throw new Error(`${where}: "${file}" is a Swagger ${doc.swagger} document. Convert it to OpenAPI 3 first.`);
  }
  if (typeof doc.openapi !== "string" || !/^3\.\d+(\.\d+)?/.test(doc.openapi)) {
    throw new Error(`${where}: "${file}" needs an "openapi" version of 3.x, found ${JSON.stringify(doc.openapi)}.`);
  }
  if (!isObject(doc.paths) && !isObject(doc.webhooks)) {
    throw new Error(`${where}: "${file}" has neither "paths" nor "webhooks", so there is nothing to document.`);
  }
  return doc;
}

/**
 * Reads the JSON or YAML document at `file` (a path inside the project, with
 * or without a leading "/") as an object. Throws when it is a URL, outside
 * the project, missing, or not valid JSON/YAML.
 */
export function readDocument(contentDir, file, where) {
  const isUrl = /^https?:\/\//.test(file);
  let text;
  let asJson;
  if (isUrl) {
    const dir = process.env.NACLAC_SPEC_CACHE;
    const cached = dir ? path.join(dir, specCacheName(file)) : undefined;
    if (cached === undefined || !fs.existsSync(cached)) throw new SpecUrlNotFetched(file, where);
    text = fs.readFileSync(cached, "utf-8");
    asJson = false;
  } else {
    const relative = file.replace(/^\/+/, "");
    const absolute = path.resolve(contentDir, relative);
    const inside = path.relative(contentDir, absolute);
    if (inside.startsWith("..") || path.isAbsolute(inside)) {
      throw new Error(`${where}: "${file}" points outside the project.`);
    }
    try {
      text = fs.readFileSync(absolute, "utf-8");
    } catch {
      throw new Error(`${where}: the specification "${file}" does not exist; expected the file at ${absolute}.`);
    }
    asJson = absolute.endsWith(".json");
  }
  let doc;
  try {
    doc = asJson ? JSON.parse(text) : parseYaml(text);
  } catch (error) {
    throw new Error(`${where}: "${file}" is not valid ${asJson ? "JSON" : "JSON or YAML"}: ${error.message}`);
  }
  if (!isObject(doc)) throw new Error(`${where}: "${file}" must contain an object at its top level.`);
  return doc;
}

/** Follows internal `$ref` chains from `node`; throws on an external or dangling reference. */
export function resolveRef(doc, node, where) {
  let current = node;
  const seen = new Set();
  while (isObject(current) && typeof current.$ref === "string") {
    const ref = current.$ref;
    if (!ref.startsWith("#/")) {
      throw new Error(`${where}: "${ref}" is not an internal reference; bundle the specification into one file first.`);
    }
    if (seen.has(ref)) throw new Error(`${where}: "${ref}" refers to itself.`);
    seen.add(ref);
    let target = doc;
    for (const part of ref.slice(2).split("/")) {
      const key = part.replace(/~1/g, "/").replace(/~0/g, "~");
      if (!isObject(target) && !Array.isArray(target)) target = undefined;
      else target = target[key];
    }
    if (target === undefined) throw new Error(`${where}: "${ref}" does not exist in the specification.`);
    current = target;
  }
  return current;
}

function urlWords(text) {
  return text
    .replace(/ /g, "-")
    .replace(/[{}(),.'/]/g, "")
    .toLowerCase();
}

function kebab(text) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, "").toLowerCase())
    .join("-");
}

function methodPathSlug(method, route) {
  const words = route
    .split("/")
    .filter((segment) => segment !== "" && !/^\{.*\}$/.test(segment))
    .join("-");
  return urlWords(`${method}-${words}`);
}

function tagLabel(doc, tagName) {
  const tag = (doc.tags ?? []).find((entry) => entry?.name === tagName);
  return tag?.["x-group"] ?? tag?.["x-displayName"] ?? tagName;
}

/**
 * Lists every documented operation of `doc` as `{ key, method, route, webhook,
 * operation, pathItem, tag, hidden }`, in document order, skipping `x-excluded`
 * operations. `key` is "METHOD /path" (webhooks: "WEBHOOK name"); `hidden` is
 * true for `x-hidden` operations, whose page exists but is not listed in the
 * sidebar. Throws on 3.2 tag hierarchies, which are not supported yet.
 */
export function listOperations(doc, where) {
  const operations = [];
  const add = (entry) => {
    const { operation } = entry;
    if (operation["x-excluded"] === true) return;
    const names = Array.isArray(operation.tags) ? operation.tags.filter((name) => typeof name === "string") : [];
    operations.push({ ...entry, tag: names[0], hidden: operation["x-hidden"] === true });
  };

  for (const [route, rawItem] of Object.entries(doc.paths ?? {})) {
    const pathItem = resolveRef(doc, rawItem, `${where} ${route}`);
    if (!isObject(pathItem)) throw new Error(`${where}: path "${route}" must be an object.`);
    for (const method of METHODS) {
      if (pathItem[method] === undefined) continue;
      if (!isObject(pathItem[method])) throw new Error(`${where}: ${method.toUpperCase()} ${route} must be an object.`);
      add({ key: `${method.toUpperCase()} ${route}`, method, route, webhook: false, operation: pathItem[method], pathItem });
    }
  }
  for (const [name, rawItem] of Object.entries(doc.webhooks ?? {})) {
    const pathItem = resolveRef(doc, rawItem, `${where} webhook ${name}`);
    for (const method of METHODS) {
      if (!isObject(pathItem) || pathItem[method] === undefined) continue;
      add({ key: `WEBHOOK ${name}`, method, route: name, webhook: true, operation: pathItem[method], pathItem });
    }
  }
  for (const tag of doc.tags ?? []) {
    if (tag?.parent !== undefined || tag?.kind !== undefined) {
      throw new Error(`${where}: tag "${tag.name}" uses "parent" or "kind" (OpenAPI 3.2 tag hierarchies), which is not supported yet.`);
    }
  }
  return operations;
}

/**
 * The page id of every operation in `operations`, as `<directory>/<tag>/<slug>`
 * (Mintlify's endpoint URL rules), with `-1`, `-2` appended to a later duplicate.
 * `slugSource` is "summary" or "operationId". Returns a Map from each
 * operation's `key` to its id and page title.
 */
export function assignIds(doc, operations, { directory, slugSource }) {
  const used = new Set();
  const result = new Map();
  for (const entry of operations) {
    const { operation } = entry;
    const mint = isObject(operation["x-mint"]) ? operation["x-mint"] : {};
    let id;
    if (typeof mint.href === "string") {
      const cleaned = mint.href.replace(/^\/+/, "").toLowerCase().split("/");
      cleaned[cleaned.length - 1] = cleaned[cleaned.length - 1].replace(/\..*$/, "");
      id = cleaned.join("/");
    } else {
      let slug;
      if (slugSource === "operationId" && typeof operation.operationId === "string") slug = kebab(operation.operationId);
      else if (typeof operation.summary === "string" && operation.summary !== "") slug = urlWords(operation.summary);
      else slug = methodPathSlug(entry.method, entry.route);
      const parts = [directory.toLowerCase()];
      if (entry.tag !== undefined) parts.push(urlWords(entry.tag));
      parts.push(slug);
      id = parts.join("/");
    }
    let candidate = id;
    for (let n = 1; used.has(candidate); n += 1) candidate = `${id}-${n}`;
    used.add(candidate);
    const metadata = isObject(mint.metadata) ? mint.metadata : {};
    const fromSlug = candidate.split("/").at(-1).replace(/-/g, " ");
    const title =
      typeof metadata.title === "string"
        ? metadata.title
        : entry.webhook || typeof operation.summary !== "string"
          ? fromSlug.charAt(0).toUpperCase() + fromSlug.slice(1)
          : operation.summary;
    result.set(entry.key, { id: candidate, title });
  }
  return result;
}

/** The sidebar group label for an operation's tag. */
export function groupLabel(doc, tag) {
  return tag === undefined ? UNTAGGED_GROUP : tagLabel(doc, tag);
}

export { DEFAULT_DIRECTORY, METHODS, isObject, urlWords };
