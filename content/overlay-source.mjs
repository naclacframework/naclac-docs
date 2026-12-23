// Finds the overlay documents that apply to a specification: the explicit
// `overlays` list of an `openapi` reference, or, when there is none, every
// overlay file of the project whose `extends` resolves to the specification.

import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { isObject, readDocument } from "./openapi.mjs";
import { applyOverlays } from "./overlay.mjs";

const SKIPPED_DIRECTORIES = new Set(["node_modules", ".git", ".next", "out"]);
const MAX_OVERLAY_FILE_BYTES = 5 * 1024 * 1024;

function projectFiles(directory) {
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || SKIPPED_DIRECTORIES.has(entry.name)) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...projectFiles(full));
    else if (/\.(json|ya?ml)$/i.test(entry.name)) found.push(full);
  }
  return found;
}

/** Every overlay file of the project, as `{ file, overlay }`, in alphabetical order of path. */
export function discoverOverlays(contentDir) {
  const overlays = [];
  for (const file of projectFiles(contentDir).sort()) {
    if (fs.statSync(file).size > MAX_OVERLAY_FILE_BYTES) continue;
    let parsed;
    try {
      const text = fs.readFileSync(file, "utf-8");
      parsed = file.endsWith(".json") ? JSON.parse(text) : parseYaml(text);
    } catch {
      continue;
    }
    if (isObject(parsed) && Object.hasOwn(parsed, "overlay")) overlays.push({ file, overlay: parsed });
  }
  return overlays;
}

function extendsSpec(contentDir, entry, specFile) {
  const target = entry.overlay.extends;
  if (typeof target !== "string") return false;
  if (/^https?:\/\//.test(specFile)) return target === specFile;
  if (/^https?:\/\//.test(target)) return false;
  return path.resolve(path.dirname(entry.file), target) === path.resolve(contentDir, specFile.replace(/^\/+/, ""));
}

/**
 * Returns a function that applies the overlays of `specFile` to a parsed
 * specification. `explicit` is the `overlays` list of the reference (or
 * undefined). Explicit overlays that fail to load or apply throw;
 * auto-discovered ones that fail are skipped with a warning.
 */
export function overlayTransform(contentDir, specFile, explicit, discovered, where) {
  if (explicit !== undefined) {
    return (doc) => {
      const overlays = explicit.map((file) => readDocument(contentDir, file, `${where} overlay "${file}"`));
      return applyOverlays(doc, overlays, where);
    };
  }
  const matching = discovered().filter((entry) => extendsSpec(contentDir, entry, specFile));
  return (doc) => {
    let current = doc;
    for (const entry of matching) {
      try {
        current = applyOverlays(structuredClone(current), [entry.overlay], `${where} overlay ${path.relative(contentDir, entry.file)}`);
      } catch (error) {
        console.warn(`Warning: the overlay ${path.relative(contentDir, entry.file)} was skipped for ${specFile}: ${error.message}`);
      }
    }
    return current;
  };
}
