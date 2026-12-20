// The responses of a generated endpoint page: one panel per status code with a
// dropdown to choose which one is shown, beside the response's media type.
"use client";

import { Children, isValidElement, useState, type ReactElement, type ReactNode } from "react";

type ItemProps = { status: string; mediaType?: string; children?: ReactNode };

export function ApiResponseItem({ children }: ItemProps) {
  return <>{children}</>;
}

export function ApiResponses({ children }: { children?: ReactNode }) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<ItemProps>[];
  const [selected, setSelected] = useState(0);
  if (items.length === 0) throw new Error("<ApiResponses> needs at least one <ApiResponseItem>.");
  for (const item of items) {
    if (typeof item.props.status !== "string") throw new Error("<ApiResponses> children must be <ApiResponseItem status=\"...\">.");
  }
  const current = items[selected];

  return (
    <div data-component-part="api-responses">
      <div className="mb-3 flex items-center justify-between gap-3">
        <select
          aria-label="Response status"
          value={selected}
          onChange={(event) => setSelected(Number(event.target.value))}
          className="rounded-lg border border-gray-200 bg-transparent px-2 py-1 text-sm font-semibold text-gray-900 dark:border-white/10 dark:bg-[rgb(var(--background-dark))] dark:text-gray-200"
        >
          {items.map((item, index) => (
            <option key={item.props.status} value={index}>
              {item.props.status}
            </option>
          ))}
        </select>
        {current.props.mediaType && (
          <span className="font-mono text-xs text-gray-500 dark:text-gray-400">{current.props.mediaType}</span>
        )}
      </div>
      {current}
    </div>
  );
}
