// Replaces every `openapi` entry of docs.json's navigation with the page ids
// of the endpoints it documents, and collects the generated MDX of those pages
// in a registry, so the rest of the renderer sees ordinary pages.

import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { DEFAULT_DIRECTORY, assignIds, groupLabel, isObject, listOperations, readSpec, tagModel } from "./openapi.mjs";
import { operationToMdx, schemaToMdx } from "./openapi-mdx.mjs";
import { assignChannelIds, channelToMdx, listChannels, readAsyncSpec } from "./asyncapi.mjs";
import { discoverOverlays, overlayTransform } from "./overlay-source.mjs";

const ENDPOINT = /^(?:(\S+)\s+)?(GET|PUT|POST|DELETE|OPTIONS|HEAD|PATCH|TRACE)\s+(\/\S*)$/;
const CONTAINER_KEYS = ["tabs", "dropdowns", "anchors", "menu", "languages", "versions", "products", "groups"];

function readReference(value, where, label = "openapi") {
  const first = Array.isArray(value) && label === "openapi" ? value[0] : value;
  if (typeof first === "string") return { file: first, directory: DEFAULT_DIRECTORY, slugSource: "summary" };
  if (isObject(first) && typeof first.source === "string") {
    if (first.slug !== undefined && first.slug !== "operationId") {
      throw new Error(`${where}: "slug" must be "operationId".`);
    }
    if (first.directory !== undefined && typeof first.directory !== "string") {
      throw new Error(`${where}: "directory" must be a string.`);
    }
    if (first.overlays !== undefined) {
      if (label !== "openapi") throw new Error(`${where}: "overlays" works only with "openapi".`);
      if (!Array.isArray(first.overlays) || first.overlays.some((file) => typeof file !== "string")) {
        throw new Error(`${where}: "overlays" must be a list of file paths or https URLs.`);
      }
      const insecure = first.overlays.find((file) => /^http:\/\//.test(file));
      if (insecure) throw new Error(`${where}: the overlay URL "${insecure}" must use https.`);
    }
    return {
      file: first.source,
      directory: first.directory ?? DEFAULT_DIRECTORY,
      slugSource: first.slug ?? "summary",
      overlays: first.overlays,
    };
  }
  throw new Error(`${where}: "${label}" must be a path, or an object with a "source" path.`);
}

/**
 * Returns `{ navigation, pages }`: `navigation` is a copy of docs.json's
 * navigation without `openapi` and `asyncapi` entries, and `pages` maps each
 * generated page id to `{ source }` (its MDX). Throws on a missing or invalid
 * specification, a listed endpoint or channel the specification lacks, and an
 * id that collides with a hand-written page.
 */
export function expandOpenApi(navigation, contentDir) {
  const pages = new Map();
  const specs = new Map();

  let discovered;
  const discoveredOverlays = () => (discovered ??= discoverOverlays(contentDir));

  const specOf = (file, where, overlays) => {
    const requested = overlays === undefined ? undefined : JSON.stringify(overlays);
    const cached = specs.get(file);
    if (cached) {
      if (requested !== undefined && cached.overlayKey !== requested) {
        throw new Error(`${where}: the specification "${file}" is referenced with different "overlays" lists; every reference to it must use the same list.`);
      }
      return cached;
    }
    const transform = overlayTransform(contentDir, file, overlays, discoveredOverlays, where);
    const doc = readSpec(contentDir, file, where, transform);
    const spec = { doc, operations: listOperations(doc, `${where} (${file})`), named: new Map(), overlayKey: requested };
    specs.set(file, spec);
    return spec;
  };

  const idsOf = (reference, where) => {
    const spec = specOf(reference.file, where, reference.overlays);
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
    pages.set(id, { source, hidden: entry.hidden === true });
    return id;
  };

  const tagGroups = (reference, where) => {
    const { spec } = idsOf(reference, where);
    const model = tagModel(spec.doc, where);
    if (!model.hierarchical) {
      const buckets = new Map();
      for (const entry of spec.operations) {
        const label = groupLabel(spec.doc, entry.tag);
        if (!buckets.has(label)) buckets.set(label, []);
        buckets.get(label).push(register(reference, entry, where));
      }
      return [...buckets.entries()].map(([group, ids]) => ({ group, pages: ids }));
    }

    const top = [];
    const nodes = new Map();
    const nodeFor = (name) => {
      if (nodes.has(name)) return nodes.get(name);
      const node = { group: groupLabel(spec.doc, name), pages: [], children: [] };
      nodes.set(name, node);
      const parent = model.declared.get(name)?.parent;
      (parent === undefined ? top : nodeFor(parent).children).push(node);
      return node;
    };
    const untagged = { group: groupLabel(spec.doc, undefined), pages: [], children: [] };
    for (const entry of spec.operations) {
      const id = register(reference, entry, where);
      (entry.tag === undefined ? untagged : nodeFor(entry.tag)).pages.push(id);
    }
    if (untagged.pages.length > 0) top.push(untagged);
    const toGroup = (node) => ({ group: node.group, pages: [...node.pages, ...node.children.map(toGroup).filter(Boolean)] });
    const hasPages = (group) => group.pages.some((page) => typeof page === "string" || hasPages(page));
    return top.map(toGroup).filter(hasPages);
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

  const asyncSpecs = new Map();
  const asyncOf = (file, where) => {
    if (!asyncSpecs.has(file)) {
      const doc = readAsyncSpec(contentDir, file, where);
      asyncSpecs.set(file, { doc, channels: listChannels(doc, `${where} (${file})`), named: new Map() });
    }
    return asyncSpecs.get(file);
  };

  const asyncGroup = (reference, where) => {
    const spec = asyncOf(reference.file, where);
    if (!spec.named.has(reference.directory)) spec.named.set(reference.directory, assignChannelIds(spec.channels, reference.directory));
    const ids = spec.named.get(reference.directory);
    const pageIds = spec.channels.map((entry) => {
      const { id, title } = ids.get(entry.key);
      if (fs.existsSync(path.join(contentDir, `${id}.mdx`))) {
        throw new Error(`${where}: the generated page "${id}" collides with the file ${id}.mdx. Change "directory" or rename the file.`);
      }
      const source = channelToMdx(spec.doc, entry, title, reference.file);
      const existing = pages.get(id);
      if (existing && existing.source !== source) {
        throw new Error(`${where}: two different channels produce the page "${id}". Give each specification its own "directory".`);
      }
      pages.set(id, { source });
      return id;
    });
    return { group: typeof spec.doc.info?.title === "string" ? spec.doc.info.title : reference.file, pages: pageIds };
  };

  const hasEndpoints = (list) => list.some((entry) => typeof entry === "string" && ENDPOINT.test(entry));

  function walk(node, inherited, where) {
    if (!isObject(node)) return node;
    const copy = { ...node };
    let asyncReferences = [];
    if (node.asyncapi !== undefined) {
      const values = Array.isArray(node.asyncapi) ? node.asyncapi : [node.asyncapi];
      asyncReferences = values.map((value) => readReference(value, `${where}.asyncapi`, "asyncapi"));
      delete copy.asyncapi;
    }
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
    if (asyncReferences.length > 0) {
      const groups = asyncReferences.map((reference) => asyncGroup(reference, `${where}.asyncapi`));
      if (typeof copy.group === "string") copy.pages = [...(copy.pages ?? []), ...groups.flatMap((group) => group.pages)];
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
    const page = readEndpointPage(contentDir, id, specOf) ?? readChannelPage(contentDir, id, asyncOf) ?? readSchemaPage(contentDir, id, specOf);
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

const CHANNEL_REFERENCE = /^(\S+)\s+(\S+)$/;

/**
 * For a hand-written page whose frontmatter has `asyncapi: "<file> <channel>"`,
 * returns `{ source }`: the page's own frontmatter and content wrapped around
 * the generated channel documentation. Returns null for other pages.
 */
function readChannelPage(contentDir, id, asyncOf) {
  const file = path.join(contentDir, `${id}.mdx`);
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf-8");
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!head || !/^asyncapi:/m.test(head[1])) return null;
  const where = `${id}.mdx`;
  const metadata = parseYaml(head[1]);
  if (!isObject(metadata) || typeof metadata.asyncapi !== "string") {
    throw new Error(`${where}: the frontmatter "asyncapi" must be a single string such as "asyncapi.yaml channelName".`);
  }
  const match = CHANNEL_REFERENCE.exec(metadata.asyncapi.trim());
  if (!match) throw new Error(`${where}: "${metadata.asyncapi}" must look like "<file> <channel>".`);
  const spec = asyncOf(match[1], where);
  const entry = spec.channels.find((candidate) => candidate.key === match[2]);
  if (!entry) throw new Error(`${where}: "${match[2]}" is not a channel of ${match[1]}.`);
  const rest = { ...metadata };
  delete rest.asyncapi;
  const title = typeof rest.title === "string" ? rest.title : entry.channel.title;
  if (typeof title !== "string") throw new Error(`${where}: needs a "title" in its frontmatter, since the channel has none.`);
  return { source: channelToMdx(spec.doc, entry, title, match[1], { metadata: rest, content: text.slice(head[0].length) }) };
}

const SCHEMA_REFERENCE = /^(\S+)\s+(\S+)$/;

/**
 * For a hand-written page whose frontmatter has `openapi-schema: "<file> Name"`,
 * returns `{ source }`: the page's own frontmatter and content wrapped around
 * the generated schema documentation. Returns null for other pages.
 */
function readSchemaPage(contentDir, id, specOf) {
  const file = path.join(contentDir, `${id}.mdx`);
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf-8");
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!head || !/^openapi-schema:/m.test(head[1])) return null;
  const where = `${id}.mdx`;
  const metadata = parseYaml(head[1]);
  if (!isObject(metadata) || typeof metadata["openapi-schema"] !== "string") {
    throw new Error(`${where}: the frontmatter "openapi-schema" must be a single string such as "openapi.json SchemaName".`);
  }
  const match = SCHEMA_REFERENCE.exec(metadata["openapi-schema"].trim());
  if (!match) {
    throw new Error(`${where}: "${metadata["openapi-schema"]}" must look like "<file> SchemaName"; name the specification file.`);
  }
  const spec = specOf(match[1], where);
  const rest = { ...metadata };
  delete rest["openapi-schema"];
  return { source: schemaToMdx(spec.doc, match[2], match[1], { metadata: rest, content: text.slice(head[0].length) }) };
}
