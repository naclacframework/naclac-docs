// Reads AsyncAPI 3.0 documents and renders each channel as the MDX source of
// its page: the server and address, the messages a client sends and receives,
// and a sample of each message. Only WebSocket (ws/wss) servers are supported;
// anything else throws instead of being skipped.

import { isObject, readDocument, resolveRef, urlWords } from "./openapi.mjs";
import { deref, field, frontmatter, jsx, mergeAll, sample, section } from "./openapi-mdx.mjs";

const WEBSOCKET_PROTOCOLS = ["ws", "wss"];

/** Reads the AsyncAPI 3.x document at `file`. Throws when it is not one, or defines no channels. */
export function readAsyncSpec(contentDir, file, where) {
  const doc = readDocument(contentDir, file, where);
  if (typeof doc.asyncapi !== "string" || !/^3\.\d+(\.\d+)?/.test(doc.asyncapi)) {
    throw new Error(`${where}: "${file}" needs an "asyncapi" version of 3.x, found ${JSON.stringify(doc.asyncapi)}.`);
  }
  if (!isObject(doc.channels) || Object.keys(doc.channels).length === 0) {
    throw new Error(`${where}: "${file}" defines no channels, so there is nothing to document.`);
  }
  return doc;
}

/** Every channel of `doc` as `{ key, channel }`, with the channel resolved from any `$ref`. */
export function listChannels(doc, where) {
  return Object.entries(doc.channels).map(([key, raw]) => {
    const channel = resolveRef(doc, raw, `${where} channel ${key}`);
    if (!isObject(channel)) throw new Error(`${where}: channel "${key}" must be an object.`);
    return { key, channel };
  });
}

/**
 * The page id of each channel as `<directory>/<slug>`, the slug taken from the
 * channel's title (or its key), with `-1`, `-2` appended to later duplicates.
 * Returns a Map from channel key to `{ id, title }`.
 */
export function assignChannelIds(channels, directory) {
  const used = new Set();
  const result = new Map();
  for (const { key, channel } of channels) {
    const title = typeof channel.title === "string" ? channel.title : key;
    const base = `${directory.toLowerCase()}/${urlWords(title)}`;
    let id = base;
    for (let n = 1; used.has(id); n += 1) id = `${base}-${n}`;
    used.add(id);
    result.set(key, { id, title });
  }
  return result;
}

function serversOf(doc, channel, where) {
  const named = isObject(doc.servers) ? doc.servers : {};
  const refs = Array.isArray(channel.servers) ? channel.servers : Object.values(named);
  const servers = refs.map((raw) => resolveRef(doc, raw, `${where} servers`));
  if (servers.length === 0) {
    throw new Error(`${where}: no servers apply to this channel. Declare a ws or wss server under "servers".`);
  }
  return servers.map((server) => {
    if (!isObject(server) || typeof server.host !== "string" || typeof server.protocol !== "string") {
      throw new Error(`${where}: every server needs a "host" and a "protocol".`);
    }
    if (!WEBSOCKET_PROTOCOLS.includes(server.protocol.toLowerCase())) {
      throw new Error(`${where}: the server protocol "${server.protocol}" is not supported; only ws and wss are.`);
    }
    const pathname = typeof server.pathname === "string" ? server.pathname : "";
    return { protocol: server.protocol.toLowerCase(), url: `${server.protocol.toLowerCase()}://${server.host}${pathname}` };
  });
}

function payloadSchema(message, where) {
  const payload = message.payload;
  if (payload === undefined) throw new Error(`${where}: the message has no "payload".`);
  if (isObject(payload) && payload.schema !== undefined && payload.type === undefined && payload.properties === undefined) {
    return payload.schema;
  }
  return payload;
}

function messagesOf(doc, channel, operation, where) {
  const raw = Array.isArray(operation.messages) ? operation.messages : Object.values(channel.messages ?? {});
  return raw.map((entry) => {
    const message = resolveRef(doc, entry, `${where} message`);
    if (!isObject(message)) throw new Error(`${where}: a message must be an object.`);
    const name = typeof entry?.$ref === "string" ? entry.$ref.split("/").at(-1) : "message";
    return { message, name };
  });
}

function messageField(ctx, { message, name }, where) {
  const title = typeof message.title === "string" ? message.title : typeof message.name === "string" ? message.name : name;
  const resolved = deref(ctx, payloadSchema(message, `${where} ${name}`), new Set(), `${where} ${name}`);
  const schema = { ...mergeAll(ctx, resolved.schema, resolved.seen, where) };
  if (typeof message.description === "string") schema.description = message.description;
  return { title, schema, message, text: field(ctx, title, schema, "message", false, resolved.seen, 0, `${where} ${name}`) };
}

function sampleOf(ctx, message, schema, where) {
  const example = Array.isArray(message.examples) ? message.examples[0] : undefined;
  if (isObject(example) && example.payload !== undefined) return example.payload;
  return sample(ctx, schema, new Set(), 0, where);
}

/**
 * Returns the MDX source of the page for one channel (an item of
 * `listChannels`), titled `title`. `page` may carry `metadata` and `content`
 * from a hand-written page that references the channel.
 */
export function channelToMdx(doc, entry, title, specName, page = {}) {
  const ctx = { doc, baseUrl: "" };
  const where = `${specName} channel ${entry.key}`;
  const { channel } = entry;
  const servers = serversOf(doc, channel, where);
  const metadata = { ...(page.metadata ?? {}) };
  if (metadata.description === undefined && page.metadata === undefined && typeof channel.description === "string") {
    metadata.description = channel.description.trim();
  }

  const operations = Object.values(doc.operations ?? {})
    .map((raw) => resolveRef(doc, raw, `${where} operation`))
    .filter((operation) => isObject(operation) && resolveRef(doc, operation.channel, `${where} operation channel`) === channel);
  if (operations.length === 0) {
    throw new Error(`${where}: no operation uses this channel, so it is unclear which messages are sent and which are received.`);
  }

  const groups = { send: [], receive: [] };
  for (const operation of operations) {
    if (operation.action !== "send" && operation.action !== "receive") {
      throw new Error(`${where}: an operation needs "action" to be "send" or "receive".`);
    }
    const bucket = operation.action === "receive" ? groups.send : groups.receive;
    for (const item of messagesOf(doc, channel, operation, where)) bucket.push(messageField(ctx, item, where));
  }

  const address = typeof channel.address === "string" ? channel.address : "/";
  const out = [frontmatter(title, metadata), ""];
  out.push(`<ApiEndpoint method=${jsx(servers[0].protocol.toUpperCase())} path=${jsx(address)} server=${jsx(servers[0].url)} />`, "");
  if (typeof page.content === "string" && page.content.trim() !== "") out.push(page.content.trim(), "");
  if (servers.length > 1) {
    out.push(section("Servers", servers.map((server) => `- \`${server.url}\``).join("\n")));
  }
  out.push(section("Send", groups.send.map((item) => item.text).join("\n")));
  out.push(section("Receive", groups.receive.map((item) => item.text).join("\n")));

  const examples = [
    ...groups.send.map((item) => ({ label: `Send: ${item.title}`, item })),
    ...groups.receive.map((item) => ({ label: `Receive: ${item.title}`, item })),
  ];
  if (examples.length > 0) {
    out.push("<RequestExample>", "<CodeGroup>");
    for (const { label, item } of examples) {
      const value = sampleOf(ctx, item.message, item.schema, where);
      out.push(`\`\`\`json ${label}`, JSON.stringify(value, null, 2), "```");
    }
    out.push("</CodeGroup>", "</RequestExample>", "");
  }
  return out.join("\n");
}
