// Layout pieces of generated API endpoint pages: the method and path header,
// and the titled sections (parameters, body, responses) under it.
import type { ReactNode } from "react";

export const METHOD_STYLES: Record<string, string> = {
  GET: "bg-green-500/15 text-green-700 dark:text-green-400",
  POST: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  PUT: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  PATCH: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
  DELETE: "bg-red-500/15 text-red-700 dark:text-red-400",
  OPTIONS: "bg-gray-500/15 text-gray-700 dark:text-gray-300",
  HEAD: "bg-gray-500/15 text-gray-700 dark:text-gray-300",
  TRACE: "bg-gray-500/15 text-gray-700 dark:text-gray-300",
  WEBHOOK: "bg-purple-500/15 text-purple-700 dark:text-purple-400",
  WS: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
  WSS: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
};

function pathParts(path: string): Array<{ text: string; param: boolean }> {
  return path
    .split("/")
    .filter((segment) => segment !== "")
    .map((segment) => ({ text: segment, param: /^\{[^}]+\}$/.test(segment) }));
}

export function ApiEndpoint({
  method,
  path,
  server,
  deprecated,
}: {
  method: string;
  path: string;
  baseUrl?: string;
  server?: string;
  deprecated?: boolean;
}) {
  const style = METHOD_STYLES[method];
  if (style === undefined) throw new Error(`<ApiEndpoint> does not know the method "${method}".`);
  return (
    <div
      data-component-part="api-endpoint"
      className="not-prose my-4 flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-gray-50/50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]"
    >
      <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${style}`}>{method}</span>
      <span className="break-all font-mono text-sm text-gray-900 dark:text-gray-200">
        {server && <span className="text-gray-500 dark:text-gray-400">{server}</span>}
        {path === "/" && <span className="px-1 text-gray-400 dark:text-gray-500">/</span>}
        {pathParts(path).map((part, index) => (
          <span key={index}>
            {(index > 0 || path.startsWith("/")) && <span className="px-1 text-gray-400 dark:text-gray-500">/</span>}
            {part.param ? (
              <span className="rounded bg-green-500/15 px-1 text-green-700 dark:text-green-400">{part.text}</span>
            ) : (
              <span className="font-semibold">{part.text}</span>
            )}
          </span>
        ))}
      </span>
      {deprecated && (
        <span className="ml-auto rounded-md bg-yellow-500/15 px-2 py-0.5 text-xs font-semibold text-yellow-700 dark:text-yellow-400">
          Deprecated
        </span>
      )}
    </div>
  );
}

export function ApiSection({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section data-component-part="api-section" className="my-6">
      <div className="mb-2 border-b border-gray-200 pb-2 text-base font-semibold text-gray-900 dark:border-white/10 dark:text-gray-200">
        {title}
      </div>
      {children}
    </section>
  );
}
