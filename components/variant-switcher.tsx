// Dropdown in the navbar for choosing between the languages, versions or
// products that docs.json's navigation defines.
"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { Switcher } from "@/content/nav";

function optionLabel(kind: Switcher["kind"], label: string): string {
  if (kind !== "languages") return label;
  return new Intl.DisplayNames(["en"], { type: "language" }).of(label) ?? label;
}

export function VariantSwitcher({ switcher }: { switcher: Switcher }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") setOpen(false);
      } else if (root.current && !root.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const current = switcher.options[switcher.current];

  return (
    <div ref={root} className="relative" data-component-part="variant-switcher">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
      >
        {optionLabel(switcher.kind, current.label)}
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M2 3.5L5 6.5L8 3.5" />
        </svg>
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 flex min-w-36 flex-col rounded-xl border border-gray-200 bg-white p-1 text-sm shadow-lg dark:border-gray-800 dark:bg-gray-950"
        >
          {switcher.options.map((option, index) => (
            <Link
              key={option.label}
              role="menuitemradio"
              aria-checked={index === switcher.current}
              href={option.href}
              onClick={() => setOpen(false)}
              className={
                "rounded-lg px-3 py-1.5 no-underline! hover:bg-gray-100 dark:hover:bg-gray-900 " +
                (index === switcher.current
                  ? "font-medium text-primary dark:text-primary-light"
                  : "text-gray-700 dark:text-gray-300")
              }
            >
              {optionLabel(switcher.kind, option.label)}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function VariantList({ switcher, onNavigate }: { switcher: Switcher; onNavigate: () => void }) {
  return (
    <div className="mt-2 flex flex-col gap-1 border-t border-gray-100 pt-3 dark:border-gray-800" data-component-part="variant-list">
      {switcher.options.map((option, index) => (
        <Link
          key={option.label}
          href={option.href}
          onClick={onNavigate}
          aria-current={index === switcher.current ? "true" : undefined}
          className={
            "py-1 text-base font-medium no-underline! transition-colors " +
            (index === switcher.current
              ? "text-primary dark:text-primary-light"
              : "text-gray-700 hover:text-primary dark:text-gray-300 dark:hover:text-primary-light")
          }
        >
          {optionLabel(switcher.kind, option.label)}
        </Link>
      ))}
    </div>
  );
}
