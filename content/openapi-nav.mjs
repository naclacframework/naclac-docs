// Replaces every `openapi` entry of docs.json's navigation with the page ids
// of the endpoints it documents, and collects the generated MDX of those pages
// in a registry, so the rest of the renderer sees ordinary pages.

import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { DEFAULT_DIRECTORY, assignIds, groupLabel, isObject, listOperations, readSpec } from "./openapi.mjs";
import { operationToMdx } from "./openapi-mdx.mjs";

const ENDPOINT = /^(?:(\S+)\s+)?(GET|PUT|POST|DELETE|OPTIONS|HEAD|PATCH|TRACE)\s+(\/\S*)$/;
const CONTAINER_KEYS = ["tabs", "dropdowns", "anchors", "menu", "languages", "versions", "products", "groups"];

function readReference(value, where) {
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first === "string") return { file: first, directory: DEFAULT_DIRECTORY, slugSource: "summary" };
  if (isObject(first) && typeof first.source === "string") {
    if (first.slug !== undefined && first.slug !== "operationId") {
      throw new Error(`${where}: "slug" must be "operationId".`);
    }
    if (first.directory !== undefined && typeof first.directory !== "string") {
      throw new Error(`${where}: "directory" must be a string.`);
    }
    return { file: first.source, directory: first.directory ?? DEFAULT_DIRECTORY, slugSource: first.slug ?? "summary" };
  }
  throw new Error(`${where}: "openapi" must be a path, or an object with a "source" path.`);
}

/**
 * Returns `{ navigation, pages }`: `navigation` is a copy of docs.json's
 * navigation without `openapi` entries, and `pages` maps each generated page
 * id to `{ source }` (its MDX). Throws on `asyncapi`, a missing or invalid
 * specification, a listed endpoint the specification lacks, and an id that
 * collides with a hand-written page.
 */
export function expandOpenApi(navigation, contentDir) {
  const pages = new Map();
  const specs = new Map();

  const specOf = (file, where) => {
    if (!specs.has(file)) {
      const doc = readSpec(contentDir, file, where);
      specs.set(file, { doc, operations: listOperations(doc, `${where} (${file})`), named: new Map() });
    }
    return specs.get(file);
  };

  const idsOf = (reference, where) => {
    const spec = specOf(reference.file, where);
    const key = `${reference.directory}|${reference.slugSource}`;
    if (!spec.named.has(key)) {
      spec.named.set(key, assignIds(spec.doc, spec.operations, { directory: reference.directory, slugSource: reference.slugSource }));
    }
    return { spec, ids: spec.named.get(key) };
  };

  const register = (reference, entry, where) => {
    const { spec, ids } = idsOf(reference, where);
    const { id, title } = ids.get(entry.key);
    if (fs.existsSync(path.join(contentDir, `${id}.mdx`))) {
      throw new Error(`${where}: the generated page "${id}" collides with the file ${id}.mdx. Change "directory" or rename the file.`);
    }
    const source = operationToMdx(spec.doc, entry, title, reference.file);
    const existing = pages.get(id);
    if (existing && existing.source !== source) {
      throw new Error(`${where}: two different endpoints produce the page "${id}". Give each specification its own "directory".`);
    }
    pages.set(id, { source });
    return id;
  };

  const tagGroups = (reference, where) => {
    const { spec } = idsOf(reference, where);
    const buckets = new Map();
    for (const entry of spec.operations) {
      const label = groupLabel(spec.doc, entry.tag);
      if (!buckets.has(label)) buckets.set(label, []);
      buckets.get(label).push(register(reference, entry, where));
    }
    return [...buckets.entries()].map(([group, ids]) => ({ group, pages: ids }));
  };

  const expandPages = (list, reference, where) =>
    list.map((entry) => {
      if (typeof entry !== "string") return walk(entry, reference, where);
      const match = ENDPOINT.exec(entry);
      if (!match) return entry;
      const own = match[1] === undefined ? reference : { ...(reference ?? { directory: DEFAULT_DIRECTORY, slugSource: "summary" }), file: match[1] };
      if (!own) throw new Error(`${where}: "${entry}" names an endpoint but no "openapi" specification applies here.`);
      const key = `${match[2]} ${match[3]}`;
      const { spec } = idsOf(own, where);
      const found = spec.operations.find((candidate) => candidate.key === key);
      if (!found) throw new Error(`${where}: "${entry}" is not an operation of ${own.file}.`);
      return register(own, found, where);
    });

  const hasEndpoints = (list) => list.some((entry) => typeof entry === "string" && ENDPOINT.test(entry));

  function walk(node, inherited, where) {
    if (!isObject(node)) return node;
    if (node.asyncapi !== undefined) {
      throw new Error(`${where}: "asyncapi" is not supported yet.`);
    }
    const copy = { ...node };
    let reference = inherited;
    const own = node.openapi !== undefined;
    if (own) {
      reference = readReference(node.openapi, `${where}.openapi`);
      delete copy.openapi;
    }
    if (Array.isArray(copy.pages)) copy.pages = expandPages(copy.pages, reference, where);
    for (const key of CONTAINER_KEYS) {
      if (Array.isArray(copy[key])) {
        copy[key] = copy[key].map((child, index) => walk(child, reference, `${where}.${key}[${index}]`));
      }
    }
    if (own && !(Array.isArray(node.pages) && hasEndpoints(node.pages))) {
      const groups = tagGroups(reference, `${where}.openapi`);
      if (typeof copy.group === "string") copy.pages = [...(copy.pages ?? []), ...groups];
      else copy.groups = [...(copy.groups ?? []), ...groups];
    }
    return copy;
  }

  const expanded = walk(navigation, undefined, "navigation");

  const listed = [];
  const collect = (node) => {
    if (Array.isArray(node)) node.forEach(collect);
    else if (isObject(node)) {
      for (const [key, value] of Object.entries(node)) {
        if (key === "pages" && Array.isArray(value)) listed.push(...value.filter((entry) => typeof entry === "string"));
        collect(value);
      }
    }
  };
  collect(expanded);
  for (const id of new Set(listed)) {
    if (pages.has(id)) continue;
    const page = readEndpointPage(contentDir, id, specOf);
    if (page) pages.set(id, page);
  }

  return { navigation: expanded, pages };
}

const PAGE_REFERENCE = /^(?:(\S+)\s+)?(?:(GET|PUT|POST|DELETE|OPTIONS|HEAD|PATCH|TRACE)\s+(\/\S*)|webhook\s+(\S+))$/;

/**
 * For a hand-written page whose frontmatter has `openapi: "<file> METHOD /path"`
 * (or `<file> webhook name`), returns `{ source }`: the page's own frontmatter
 * and content wrapped around the generated endpoint documentation. Returns null
 * for pages without that frontmatter.
 */
function readEndpointPage(contentDir, id, specOf) {
  const file = path.join(contentDir, `${id}.mdx`);
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf-8");
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!head || !/^openapi:/m.test(head[1])) return null;
  const where = `${id}.mdx`;
  const metadata = parseYaml(head[1]);
  if (!isObject(metadata) || typeof metadata.openapi !== "string") {
    throw new Error(`${where}: the frontmatter "openapi" must be a single string such as "openapi.json GET /users".`);
  }
  const match = PAGE_REFERENCE.exec(metadata.openapi.trim());
  if (!match) throw new Error(`${where}: "${metadata.openapi}" must look like "<file> GET /path" or "<file> webhook name".`);
  if (match[1] === undefined) {
    throw new Error(`${where}: name the specification file in "openapi", for example "openapi.json ${metadata.openapi}".`);
  }
  const key = match[4] === undefined ? `${match[2]} ${match[3]}` : `WEBHOOK ${match[4]}`;
  const spec = specOf(match[1], where);
  const entry = spec.operations.find((candidate) => candidate.key === key);
  if (!entry) throw new Error(`${where}: "${key}" is not an operation of ${match[1]}.`);
  const rest = { ...metadata };
  delete rest.openapi;
  if (typeof rest.title !== "string" && typeof entry.operation.summary !== "string") {
    throw new Error(`${where}: needs a "title" in its frontmatter, since ${key} has no summary.`);
  }
  const title = typeof rest.title === "string" ? rest.title : entry.operation.summary;
  return { source: operationToMdx(spec.doc, entry, title, match[1], { metadata: rest, content: text.slice(head[0].length) }) };
}
