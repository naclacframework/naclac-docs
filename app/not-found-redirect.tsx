// Client part of the 404 page: forwards the visitor when the missing address
// matches a wildcard redirect from docs.json.
"use client";

import { useEffect } from "react";
import { matchRedirect, type RedirectPattern } from "@/content/redirect-match";

export function NotFoundRedirect({ patterns }: { patterns: RedirectPattern[] }) {
  useEffect(() => {
    const destination = matchRedirect(patterns, window.location.pathname);
    if (destination === null) return;
    const hash = destination.includes("#") ? "" : window.location.hash;
    window.location.replace(`${destination}${hash}`);
  }, [patterns]);
  return null;
}
