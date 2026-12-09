"use client";

import { useState } from "react";

export function Feedback() {
  const [submitted, setSubmitted] = useState<"up" | "down" | null>(null);

  return (
    <div className="not-prose mt-12 pt-6 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 dark:border-gray-800/60">
      <span className="text-sm text-gray-500 dark:text-gray-400">
        {submitted ? "Thank you for your feedback!" : "Was this page helpful?"}
      </span>
      <div className="flex gap-3 items-center">
        <button
          type="button"
          id="feedback-thumbs-up"
          onClick={() => setSubmitted("up")}
          aria-label="Helpful"
          className={
            "px-3.5 py-2 flex flex-row gap-3 items-center rounded-xl text-sm transition-colors border " +
            (submitted === "up"
              ? "border-primary text-primary dark:text-primary-light bg-primary/10"
              : "border-gray-200/70 dark:border-white/10 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 bg-white/50 dark:bg-white/5 hover:border-gray-400 dark:hover:border-gray-600")
          }
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-4 shrink-0"
          >
            <path d="M5.25 7.494C5.25 7.014 5.423 6.55 5.736 6.187L10 1.25C10.854 1.677 11.25 2.678 10.92 3.574L9.75 6.75H14.152C15.465 6.75 16.421 7.993 16.085 9.262L14.894 13.762C14.662 14.639 13.868 15.25 12.961 15.25H7.25C6.145 15.25 5.25 14.355 5.25 13.25" />
            <path d="M4.25 6.75H2.75C2.19772 6.75 1.75 7.19772 1.75 7.75V14.25C1.75 14.8023 2.19772 15.25 2.75 15.25H4.25C4.80228 15.25 5.25 14.8023 5.25 14.25V7.75C5.25 7.19772 4.80228 6.75 4.25 6.75Z" />
          </svg>
          <small className="text-sm font-normal leading-4">Yes</small>
        </button>
        <button
          type="button"
          id="feedback-thumbs-down"
          onClick={() => setSubmitted("down")}
          aria-label="Not helpful"
          className={
            "px-3.5 py-2 flex flex-row gap-3 items-center rounded-xl text-sm transition-colors border " +
            (submitted === "down"
              ? "border-primary text-primary dark:text-primary-light bg-primary/10"
              : "border-gray-200/70 dark:border-white/10 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 bg-white/50 dark:bg-white/5 hover:border-gray-400 dark:hover:border-gray-600")
          }
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-4 shrink-0"
          >
            <path d="M5.25 10.506C5.25 10.986 5.423 11.45 5.736 11.813L10 16.75C10.854 16.323 11.25 15.322 10.92 14.426L9.75 11.25H14.152C15.465 11.25 16.421 10.007 16.085 8.738L14.894 4.238C14.662 3.361 13.868 2.75 12.961 2.75H7.25C6.145 2.75 5.25 3.645 5.25 4.75" />
            <path d="M4.25 2.75H2.75C2.19772 2.75 1.75 3.19772 1.75 3.75V10.25C1.75 10.8023 2.19772 11.25 2.75 11.25H4.25C4.80228 11.25 5.25 10.8023 5.25 10.25V3.75C5.25 3.19772 4.80228 2.75 4.25 2.75Z" />
          </svg>
          <small className="text-sm font-normal leading-4">No</small>
        </button>
      </div>
    </div>
  );
}
