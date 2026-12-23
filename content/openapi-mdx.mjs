// Renders one OpenAPI operation as the MDX source of its endpoint page:
// header, authorization, parameters, request body, responses and generated
// request/response examples. Output uses only components the renderer already
// has, so search and Markdown export treat it like a hand-written page.

import { isObject, resolveRef } from "./openapi.mjs";

const MAX_DEPTH = 8;
const MEDIA_PREFERENCE = ["application/json", "application/x-www-form-urlencoded", "multipart/form-data"];

function jsx(value) {
  return `{${JSON.stringify(value)}}`;
}

/** Escapes text for MDX body position, leaving code spans and fences untouched. */
function escapeMdx(text) {
  return String(text)
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, index) => (index % 2 === 1 ? part : part.replace(/[{}<]/g, (char) => `\\${char}`)))
    .join("");
}

function refName(node) {
  return typeof node?.$ref === "string" ? node.$ref.split("/").at(-1) : undefined;
}

function deref(ctx, node, seen, where) {
  const name = refName(node);
  const schema = resolveRef(ctx.doc, node, where);
  if (!isObject(schema)) throw new Error(`${where}: expected a schema object.`);
  const ref = typeof node?.$ref === "string" ? node.$ref : undefined;
  if (ref !== undefined && seen.has(ref)) return { schema, name, cyclic: true, seen };
  return { schema, name, cyclic: false, seen: ref === undefined ? seen : new Set([...seen, ref]) };
}

function mergeAll(ctx, schema, seen, where) {
  if (!Array.isArray(schema.allOf)) return schema;
  const merged = { ...schema };
  delete merged.allOf;
  const own = merged.properties ?? {};
  merged.properties = {};
  for (const member of schema.allOf) {
    const part = mergeAll(ctx, deref(ctx, member, seen, where).schema, seen, where);
    merged.properties = { ...merged.properties, ...(part.properties ?? {}) };
    merged.required = [...new Set([...(merged.required ?? []), ...(part.required ?? [])])];
    for (const key of ["type", "description", "format", "enum", "items", "additionalProperties"]) {
      if (merged[key] === undefined && part[key] !== undefined) merged[key] = part[key];
    }
  }
  merged.properties = { ...merged.properties, ...own };
  if (Object.keys(merged.properties).length === 0) delete merged.properties;
  if (merged.type === undefined && merged.properties) merged.type = "object";
  return merged;
}

function typeLabel(ctx, schema, seen, where) {
  if (Array.isArray(schema.oneOf)) return "oneOf";
  if (Array.isArray(schema.anyOf)) return "anyOf";
  const types = Array.isArray(schema.type) ? schema.type : schema.type === undefined ? [] : [schema.type];
  const shown = types.filter((type) => type !== "null");
  let label = shown.length === 0 ? (schema.properties ? "object" : "any") : shown.join(" | ");
  if (shown[0] === "array" && schema.items !== undefined) {
    const inner = deref(ctx, schema.items, seen, where);
    label = `${typeLabel(ctx, mergeAll(ctx, inner.schema, inner.seen, where), inner.seen, where)}[]`;
  } else if (Array.isArray(schema.enum)) {
    label = `enum<${shown[0] ?? "string"}>`;
  } else if (typeof schema.format === "string" && shown.length === 1) {
    label = `${shown[0]}<${schema.format}>`;
  }
  return label;
}

function describe(schema) {
  const lines = [];
  if (typeof schema.description === "string" && schema.description.trim() !== "") lines.push(escapeMdx(schema.description.trim()));
  if (Array.isArray(schema.enum)) {
    lines.push(`Available options: ${schema.enum.map((value) => `\`${JSON.stringify(value)}\``).join(", ")}`);
  }
  const low = schema.minimum ?? schema.exclusiveMinimum;
  const high = schema.maximum ?? schema.exclusiveMaximum;
  if (typeof low === "number" && typeof high === "number") lines.push(`Required range: \`${low} <= x <= ${high}\``);
  else if (typeof low === "number") lines.push(`Required range: \`x >= ${low}\``);
  else if (typeof high === "number") lines.push(`Required range: \`x <= ${high}\``);
  if (typeof schema.minLength === "number" || typeof schema.maxLength === "number") {
    lines.push(`String length: \`${schema.minLength ?? 0}\` to \`${schema.maxLength ?? "unbounded"}\``);
  }
  if (typeof schema.pattern === "string") lines.push(`Pattern: \`${schema.pattern.replace(/`/g, "'")}\``);
  const example = schema.example ?? (Array.isArray(schema.examples) ? schema.examples[0] : undefined);
  if (example !== undefined) lines.push(`Example: \`${JSON.stringify(example)}\``);
  return lines.join("\n\n");
}

function pills(schema) {
  const mint = isObject(schema["x-mint"]) ? schema["x-mint"] : {};
  const post = [];
  if (schema.nullable === true || (Array.isArray(schema.type) && schema.type.includes("null"))) post.push("nullable");
  if (schema.readOnly === true) post.push("read-only");
  if (schema.writeOnly === true) post.push("write-only");
  return {
    pre: Array.isArray(mint.pre) ? mint.pre.map(String) : [],
    post: [...post, ...(Array.isArray(mint.post) ? mint.post.map(String) : [])],
  };
}

function openTag(component, locator, schema, label, required) {
  const { pre, post } = pills(schema);
  const attrs = [`${locator.attribute}=${jsx(locator.name)}`, `type=${jsx(label)}`];
  if (required) attrs.push("required");
  if (schema.default !== undefined) attrs.push(`default=${jsx(typeof schema.default === "string" ? schema.default : JSON.stringify(schema.default))}`);
  if (schema.deprecated === true) attrs.push("deprecated");
  if (pre.length > 0) attrs.push(`pre=${jsx(pre)}`);
  if (post.length > 0) attrs.push(`post=${jsx(post)}`);
  return `<${component} ${attrs.join(" ")}>`;
}

/**
 * The fields of an object schema as ParamField/ResponseField elements,
 * nesting child attributes in an Expandable. `kind` is "body", "path",
 * "query" or "header" for requests and "response" for responses.
 */
function propertyFields(ctx, schema, kind, seen, depth, where) {
  const required = new Set(schema.required ?? []);
  const out = [];
  for (const [name, rawChild] of Object.entries(schema.properties ?? {})) {
    out.push(field(ctx, name, rawChild, kind, required.has(name), seen, depth, `${where}.${name}`));
  }
  return out.join("\n");
}

function childContent(ctx, schema, kind, seen, depth, where) {
  if (depth >= MAX_DEPTH) return "";
  const own = Array.isArray(schema.oneOf) ? schema.oneOf : Array.isArray(schema.anyOf) ? schema.anyOf : null;
  if (own) {
    const tabs = own.map((option, index) => {
      const inner = deref(ctx, option, seen, where);
      const merged = mergeAll(ctx, inner.schema, inner.seen, where);
      const title = merged.title ?? inner.name ?? `Option ${index + 1}`;
      const body = inner.cyclic ? "" : schemaBody(ctx, merged, kind, inner.seen, depth + 1, `${where}[${index}]`);
      return `<Tab title=${jsx(String(title))}>\n${describe(merged)}\n\n${body}\n</Tab>`;
    });
    return `<Tabs>\n${tabs.join("\n")}\n</Tabs>`;
  }
  return schemaBody(ctx, schema, kind, seen, depth + 1, where);
}

function schemaBody(ctx, schema, kind, seen, depth, where) {
  if (depth > MAX_DEPTH) return "";
  const merged = mergeAll(ctx, schema, seen, where);
  if (Array.isArray(merged.oneOf) || Array.isArray(merged.anyOf)) return childContent(ctx, merged, kind, seen, depth, where);
  if (merged.properties) return propertyFields(ctx, merged, kind, seen, depth, where);
  const types = Array.isArray(merged.type) ? merged.type : [merged.type];
  if (types.includes("array") && merged.items !== undefined) {
    const inner = deref(ctx, merged.items, seen, where);
    if (inner.cyclic) return "";
    return schemaBody(ctx, mergeAll(ctx, inner.schema, inner.seen, where), kind, inner.seen, depth, `${where}[]`);
  }
  if (isObject(merged.additionalProperties)) {
    const inner = deref(ctx, merged.additionalProperties, seen, where);
    if (inner.cyclic) return "";
    return schemaBody(ctx, mergeAll(ctx, inner.schema, inner.seen, where), kind, inner.seen, depth, `${where}{}`);
  }
  return "";
}

function field(ctx, name, rawSchema, kind, required, seen, depth, where) {
  const resolved = deref(ctx, rawSchema, seen, where);
  const schema = mergeAll(ctx, resolved.schema, resolved.seen, where);
  const label = typeLabel(ctx, schema, resolved.seen, where);
  const named = kind === "response" || kind === "message";
  const component = named ? "ResponseField" : "ParamField";
  const locator = named ? { attribute: "name", name } : { attribute: kind, name };
  const text = describe(schema);
  const nested = resolved.cyclic ? "" : childContent(ctx, schema, kind, resolved.seen, depth, where);
  const recursive = resolved.cyclic ? `\n\nRecursive reference to \`${resolved.name}\`.` : "";
  const expandable = nested.trim() === "" ? "" : `\n<Expandable title="child attributes">\n${nested}\n</Expandable>\n`;
  return `${openTag(component, locator, schema, label, required)}\n${text}${recursive}${expandable}\n</${component}>`;
}

function sample(ctx, rawSchema, seen, depth, where) {
  if (depth > MAX_DEPTH) return null;
  const resolved = deref(ctx, rawSchema, seen, where);
  if (resolved.cyclic) return null;
  const schema = mergeAll(ctx, resolved.schema, resolved.seen, where);
  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.examples) && schema.examples.length > 0) return schema.examples[0];
  if (schema.default !== undefined) return schema.default;
  if (Array.isArray(schema.enum)) return schema.enum[0];
  const option = Array.isArray(schema.oneOf) ? schema.oneOf[0] : Array.isArray(schema.anyOf) ? schema.anyOf[0] : undefined;
  if (option !== undefined) return sample(ctx, option, resolved.seen, depth + 1, where);
  const types = Array.isArray(schema.type) ? schema.type.filter((type) => type !== "null") : [schema.type];
  const type = types[0] ?? (schema.properties ? "object" : undefined);
  if (type === "object") {
    const value = {};
    for (const [name, child] of Object.entries(schema.properties ?? {})) {
      value[name] = sample(ctx, child, resolved.seen, depth + 1, `${where}.${name}`);
    }
    return value;
  }
  if (type === "array") {
    return schema.items === undefined ? [] : [sample(ctx, schema.items, resolved.seen, depth + 1, `${where}[]`)];
  }
  if (type === "integer" || type === "number") return 0;
  if (type === "boolean") return true;
  if (type === "string") {
    const byFormat = {
      "date-time": "2024-01-01T00:00:00Z",
      date: "2024-01-01",
      uuid: "3c90c3cc-0d44-4b50-8888-8dd25736052a",
      email: "user@example.com",
      uri: "https://example.com",
    };
    return byFormat[schema.format] ?? "<string>";
  }
  return null;
}

function arrayNote(ctx, schema, seen, where) {
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (!types.includes("array") || schema.items === undefined) return "";
  const inner = deref(ctx, schema.items, seen, where);
  return `Array of \`${typeLabel(ctx, mergeAll(ctx, inner.schema, inner.seen, where), inner.seen, where)}\`:\n\n`;
}

function mediaFor(content, where) {
  if (!isObject(content)) return null;
  const types = Object.keys(content);
  if (types.length === 0) return null;
  const type = MEDIA_PREFERENCE.find((candidate) => types.includes(candidate)) ?? types[0];
  if (!isObject(content[type])) throw new Error(`${where}: media type "${type}" must be an object.`);
  return { type, media: content[type] };
}

function exampleValue(ctx, media, where) {
  if (media.example !== undefined) return media.example;
  if (isObject(media.examples)) {
    const first = Object.values(media.examples)[0];
    const resolved = resolveRef(ctx.doc, first, where);
    if (isObject(resolved) && resolved.value !== undefined) return resolved.value;
  }
  return media.schema === undefined ? undefined : sample(ctx, media.schema, new Set(), 0, where);
}

function parametersOf(ctx, entry, where) {
  const merged = new Map();
  for (const list of [entry.pathItem.parameters, entry.operation.parameters]) {
    for (const raw of list ?? []) {
      const parameter = resolveRef(ctx.doc, raw, where);
      if (!isObject(parameter) || typeof parameter.name !== "string" || typeof parameter.in !== "string") {
        throw new Error(`${where}: every parameter needs a "name" and an "in".`);
      }
      merged.set(`${parameter.in}:${parameter.name}`, parameter);
    }
  }
  return [...merged.values()];
}

function securityOf(ctx, entry) {
  const requirements = entry.operation.security ?? ctx.doc.security ?? [];
  const names = new Set();
  for (const requirement of requirements) for (const name of Object.keys(requirement ?? {})) names.add(name);
  const schemes = ctx.doc.components?.securitySchemes ?? {};
  return [...names].map((name) => {
    const scheme = resolveRef(ctx.doc, schemes[name], `securitySchemes.${name}`);
    if (!isObject(scheme)) throw new Error(`The operation requires the security scheme "${name}", which components.securitySchemes does not define.`);
    return { name, scheme };
  });
}

function authField(scheme) {
  const note = typeof scheme.description === "string" ? `${escapeMdx(scheme.description.trim())}\n` : "";
  if (scheme.type === "apiKey") {
    const kind = scheme.in === "query" ? "query" : "header";
    const name = scheme.in === "cookie" ? "Cookie" : scheme.name;
    return {
      field: `<ParamField ${kind}=${jsx(name)} type="string" required>\n${note}</ParamField>`,
      header: scheme.in === "header" ? [scheme.name, "<api-key>"] : scheme.in === "cookie" ? ["Cookie", `${scheme.name}=<api-key>`] : null,
      query: scheme.in === "query" ? [scheme.name, "<api-key>"] : null,
    };
  }
  if (scheme.type === "http") {
    const word = String(scheme.scheme ?? "bearer").toLowerCase() === "basic" ? "Basic" : "Bearer";
    const placeholder = word === "Basic" ? "<credentials>" : "<token>";
    return {
      field: `<ParamField header="Authorization" type="string" required>\n${note}</ParamField>`,
      header: ["Authorization", `${word} ${placeholder}`],
      query: null,
    };
  }
  if (scheme.type === "oauth2" || scheme.type === "openIdConnect") {
    return {
      field: `<ParamField header="Authorization" type="string" required>\n${note}</ParamField>`,
      header: ["Authorization", "Bearer <token>"],
      query: null,
    };
  }
  throw new Error(`Security scheme type "${scheme.type}" is not supported.`);
}

function section(title, body) {
  return body.trim() === "" ? "" : `<ApiSection title=${jsx(title)}>\n${body}\n</ApiSection>\n`;
}

function pyLiteral(value) {
  return JSON.stringify(value, null, 4)
    .replace(/\btrue\b(?=[,\n\s}\]]|$)/g, "True")
    .replace(/\bfalse\b(?=[,\n\s}\]]|$)/g, "False")
    .replace(/\bnull\b(?=[,\n\s}\]]|$)/g, "None");
}

function requestExamples(ctx, entry, urlPath, queries, headers, body, where) {
  const method = entry.method.toUpperCase();
  const base = ctx.baseUrl;
  const query = queries.length > 0 ? `?${queries.map(([key, value]) => `${key}=${value}`).join("&")}` : "";
  const url = `${base}${urlPath}${query}`;
  const headerList = [...headers];
  const hasBody = body !== null;
  if (hasBody) headerList.push(["Content-Type", body.type]);

  const curl = [`curl --request ${method} \\`, `  --url ${shellQuote(url)} \\`];
  for (const [key, value] of headerList) curl.push(`  --header ${shellQuote(`${key}: ${value}`)} \\`);
  if (hasBody) {
    curl.push(`  --data ${shellQuote(bodyText(body))}`);
  } else {
    curl[curl.length - 1] = curl[curl.length - 1].replace(/ \\$/, "");
  }

  const headerObject = Object.fromEntries(headerList);
  const optionsLines = [`method: ${JSON.stringify(method)}`];
  if (headerList.length > 0) optionsLines.push(`headers: ${JSON.stringify(headerObject)}`);
  if (hasBody) optionsLines.push(`body: ${body.type === "application/json" ? `JSON.stringify(${JSON.stringify(body.value)})` : JSON.stringify(bodyText(body))}`);
  const js = [
    `const options = {${optionsLines.join(", ")}};`,
    "",
    `fetch(${JSON.stringify(url)}, options)`,
    "  .then(res => res.json())",
    "  .then(res => console.log(res))",
    "  .catch(err => console.error(err));",
  ];

  const py = ["import requests", "", `url = ${JSON.stringify(url)}`, ""];
  if (hasBody && body.type === "application/json") py.push(`payload = ${pyLiteral(body.value)}`);
  else if (hasBody) py.push(`payload = ${JSON.stringify(bodyText(body))}`);
  py.push(`headers = ${pyLiteral(headerObject)}`, "");
  const call = hasBody ? (body.type === "application/json" ? ", json=payload" : ", data=payload") : "";
  py.push(`response = requests.request(${JSON.stringify(method)}, url${call}, headers=headers)`, "", "print(response.text)");

  return [
    "```bash cURL",
    ...curl,
    "```",
    "```python Python",
    ...py,
    "```",
    "```javascript JavaScript",
    ...js,
    "```",
  ].join("\n");
}

function shellQuote(text) {
  return `'${String(text).replace(/'/g, `'\\''`)}'`;
}

function bodyText(body) {
  if (body.type === "application/json") return JSON.stringify(body.value, null, 2);
  if (body.type === "application/x-www-form-urlencoded" && isObject(body.value)) {
    return Object.entries(body.value)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
      .join("&");
  }
  return typeof body.value === "string" ? body.value : JSON.stringify(body.value);
}

function responsesMdx(ctx, entry, where) {
  const responses = entry.operation.responses;
  if (!isObject(responses)) return { tabs: "", examples: [] };
  const panels = [];
  const examples = [];
  for (const [status, raw] of Object.entries(responses)) {
    const response = resolveRef(ctx.doc, raw, `${where} response ${status}`);
    const text = typeof response.description === "string" ? escapeMdx(response.description.trim()) : "";
    const picked = mediaFor(response.content, `${where} response ${status}`);
    let fields = "";
    if (picked?.media.schema !== undefined) {
      const resolved = deref(ctx, picked.media.schema, new Set(), `${where} response ${status}`);
      const schema = mergeAll(ctx, resolved.schema, resolved.seen, where);
      fields = resolved.cyclic ? "" : schemaBody(ctx, schema, "response", resolved.seen, 0, `${where} response ${status}`);
      if (fields !== "") fields = `${arrayNote(ctx, schema, resolved.seen, where)}${fields}`;
      if (fields === "") fields = `<ResponseField name="(body)" type=${jsx(typeLabel(ctx, schema, resolved.seen, where))}>\n${describe(schema)}\n</ResponseField>`;
      const value = exampleValue(ctx, picked.media, `${where} response ${status}`);
      if (value !== undefined) examples.push({ status, value });
    } else if (picked) {
      const value = exampleValue(ctx, picked.media, `${where} response ${status}`);
      if (value !== undefined) examples.push({ status, value });
    }
    panels.push({ status, mediaType: picked?.type, body: `${text}\n\n${fields}` });
  }
  if (panels.length === 0) return { tabs: "", examples };
  const items = panels
    .map(
      (panel) =>
        `<ApiResponseItem status=${jsx(panel.status)}${panel.mediaType ? ` mediaType=${jsx(panel.mediaType)}` : ""}>\n${panel.body}\n</ApiResponseItem>`
    )
    .join("\n");
  return { tabs: `<ApiResponses>\n${items}\n</ApiResponses>`, examples };
}

function frontmatter(title, extra) {
  const lines = ["---", `title: ${JSON.stringify(title)}`];
  for (const [key, value] of Object.entries(extra)) {
    if (key === "title" || key === "openapi") continue;
    lines.push(`${/^[A-Za-z][\w-]*$/.test(key) ? key : JSON.stringify(key)}: ${JSON.stringify(value)}`);
  }
  lines.push("---");
  return lines.join("\n");
}

/** Server base URL of `doc`: the first server with its variables replaced by their defaults, or "" when none is declared. */
export function baseUrlOf(doc) {
  const server = doc.servers?.[0];
  if (!isObject(server) || typeof server.url !== "string") return "";
  return server.url.replace(/\{([^}]+)\}/g, (_whole, name) => {
    const value = server.variables?.[name]?.default;
    if (value === undefined) throw new Error(`Server URL "${server.url}" uses the variable "${name}", which has no default.`);
    return String(value);
  }).replace(/\/+$/, "");
}

/**
 * Returns the MDX source of the page that documents `entry` (one item of
 * `listOperations`), titled `title`. `doc` is the whole specification.
 */
export function operationToMdx(doc, entry, title, specName, page = {}) {
  const ctx = { doc, baseUrl: baseUrlOf(doc) };
  const where = `${specName} ${entry.key}`;
  const operation = entry.operation;
  const mint = isObject(operation["x-mint"]) ? operation["x-mint"] : {};
  const metadata = { ...(isObject(mint.metadata) ? mint.metadata : {}), ...(page.metadata ?? {}) };
  if (typeof metadata.title === "string") title = metadata.title;
  metadata.apiMethod = entry.webhook ? "WEBHOOK" : entry.method.toUpperCase();
  if (metadata.tag === undefined && entry.badge !== undefined) metadata.tag = entry.badge;
  if (operation.deprecated === true) metadata.deprecated = true;
  if (metadata.description === undefined && typeof operation.description === "string" && operation.description.trim() !== "") {
    metadata.description = operation.description.trim();
  }

  const security = securityOf(ctx, entry).map(({ scheme }) => authField(scheme));
  const parameters = parametersOf(ctx, entry, where);
  const parts = { path: [], query: [], header: [], cookie: [] };
  for (const parameter of parameters) {
    if (!(parameter.in in parts)) throw new Error(`${where}: parameter "${parameter.name}" has an unknown location "${parameter.in}".`);
    const resolved = deref(ctx, parameter.schema ?? { type: "string" }, new Set(), where);
    const schema = { ...mergeAll(ctx, resolved.schema, resolved.seen, where) };
    if (parameter.description !== undefined && schema.description === undefined) schema.description = parameter.description;
    if (parameter.example !== undefined) schema.example = parameter.example;
    if (parameter.deprecated === true) schema.deprecated = true;
    const label = typeLabel(ctx, schema, resolved.seen, where);
    const kind = parameter.in === "cookie" ? "header" : parameter.in;
    const nested = childContent(ctx, schema, "query", resolved.seen, 0, where);
    parts[parameter.in].push({
      mdx: `${openTag("ParamField", { attribute: kind, name: parameter.name }, schema, label, parameter.required === true || parameter.in === "path")}\n${describe(schema)}${nested.trim() ? `\n<Expandable title="child attributes">\n${nested}\n</Expandable>\n` : ""}\n</ParamField>`,
      parameter,
      value: parameter.example ?? sample(ctx, parameter.schema ?? { type: "string" }, new Set(), 0, where),
    });
  }

  const headerPairs = [];
  const queryPairs = [];
  for (const item of security) {
    const auth = item;
    if (auth.header) headerPairs.push(auth.header);
    if (auth.query) queryPairs.push(auth.query);
  }
  for (const item of parts.header) if (item.parameter.required === true) headerPairs.push([item.parameter.name, String(item.value)]);
  for (const item of parts.cookie) if (item.parameter.required === true) headerPairs.push(["Cookie", `${item.parameter.name}=${String(item.value)}`]);
  for (const item of parts.query) if (item.parameter.required === true) queryPairs.push([item.parameter.name, encodeURIComponent(String(item.value))]);

  const urlPath = entry.webhook ? "" : entry.route;

  let bodyMdx = "";
  let bodyExample = null;
  if (operation.requestBody !== undefined) {
    const requestBody = resolveRef(doc, operation.requestBody, `${where} requestBody`);
    const picked = mediaFor(requestBody.content, `${where} requestBody`);
    if (picked) {
      const text = typeof requestBody.description === "string" ? `${escapeMdx(requestBody.description.trim())}\n\n` : "";
      let fields = "";
      if (picked.media.schema !== undefined) {
        const resolved = deref(ctx, picked.media.schema, new Set(), `${where} requestBody`);
        const schema = mergeAll(ctx, resolved.schema, resolved.seen, where);
        fields = resolved.cyclic ? "" : schemaBody(ctx, schema, "body", resolved.seen, 0, `${where} requestBody`);
        if (fields !== "") fields = `${arrayNote(ctx, schema, resolved.seen, where)}${fields}`;
        if (fields === "") fields = `<ParamField body="(body)" type=${jsx(typeLabel(ctx, schema, resolved.seen, where))}${requestBody.required === true ? " required" : ""}>\n${describe(schema)}\n</ParamField>`;
      }
      bodyMdx = section(`Body · ${picked.type}`, `${text}${fields}`);
      const value = exampleValue(ctx, picked.media, `${where} requestBody`);
      if (value !== undefined) bodyExample = { type: picked.type, value };
    }
  }

  const { tabs: responseTabs, examples: responseExamples } = responsesMdx(ctx, entry, where);

  const out = [frontmatter(title, metadata), ""];
  out.push(`<ApiEndpoint method=${jsx(entry.webhook ? "WEBHOOK" : entry.method.toUpperCase())} path=${jsx(entry.webhook ? entry.route : entry.route)}${ctx.baseUrl && !entry.webhook ? ` baseUrl=${jsx(ctx.baseUrl)}` : ""}${operation.deprecated === true || metadata.deprecated === true ? " deprecated" : ""} />`, "");
  if (typeof mint.content === "string") out.push(mint.content, "");
  if (typeof page.content === "string" && page.content.trim() !== "") out.push(page.content.trim(), "");
  out.push(section("Authorizations", security.map((item) => item.field).join("\n")));
  out.push(section("Path Parameters", parts.path.map((item) => item.mdx).join("\n")));
  out.push(section("Query Parameters", parts.query.map((item) => item.mdx).join("\n")));
  out.push(section("Headers", parts.header.map((item) => item.mdx).join("\n")));
  out.push(section("Cookies", parts.cookie.map((item) => item.mdx).join("\n")));
  out.push(bodyMdx);
  out.push(section("Response", responseTabs));

  if (!entry.webhook) {
    out.push(
      "<RequestExample>",
      "<CodeGroup>",
      requestExamples(ctx, entry, urlPath, queryPairs, headerPairs, bodyExample, where),
      "</CodeGroup>",
      "</RequestExample>",
      ""
    );
  }
  if (responseExamples.length > 0) {
    out.push("<ResponseExample>", "<CodeGroup>");
    for (const example of responseExamples) {
      out.push(`\`\`\`json ${example.status}`, JSON.stringify(example.value, null, 2), "```");
    }
    out.push("</CodeGroup>", "</ResponseExample>", "");
  }
  return out.filter((line) => line !== undefined).join("\n");
}

export { describe, deref, escapeMdx, field, frontmatter, jsx, mergeAll, sample, schemaBody, section, typeLabel };

/**
 * Returns the MDX source of the page for the schema `name` of
 * `components.schemas`: the schema's description and its fields. `page` may
 * carry `metadata` and `content` from the hand-written page that references it.
 */
export function schemaToMdx(doc, name, specName, page = {}) {
  const ctx = { doc, baseUrl: "" };
  const where = `${specName} schema ${name}`;
  if (doc.components?.schemas?.[name] === undefined) {
    throw new Error(`${where}: components.schemas has no schema named "${name}".`);
  }
  const resolved = deref(ctx, { $ref: `#/components/schemas/${name}` }, new Set(), where);
  const schema = mergeAll(ctx, resolved.schema, resolved.seen, where);
  const metadata = { ...(page.metadata ?? {}) };
  const title = typeof metadata.title === "string" ? metadata.title : typeof schema.title === "string" ? schema.title : name;
  if (metadata.description === undefined && typeof schema.description === "string" && schema.description.trim() !== "") {
    metadata.description = schema.description.trim();
  }
  let fields = schemaBody(ctx, schema, "response", resolved.seen, 0, where);
  if (fields === "") {
    fields = `<ResponseField name=${jsx(name)} type=${jsx(typeLabel(ctx, schema, resolved.seen, where))}>\n${describe(schema)}\n</ResponseField>`;
  }
  const out = [frontmatter(title, metadata), ""];
  if (typeof page.content === "string" && page.content.trim() !== "") out.push(page.content.trim(), "");
  out.push(`${arrayNote(ctx, schema, resolved.seen, where)}${fields}`, "");
  return out.join("\n");
}
