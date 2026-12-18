// Client wrapper that renders a ```mermaid fence. The Mermaid library is
// loaded only in the browser, and only on pages that contain a diagram.
"use client";

import dynamic from "next/dynamic";
import { Mermaid } from "@mintlify/components";

const Diagram = dynamic(async () => Mermaid, { ssr: false });

export function MermaidDiagram({ chart }: { chart: string }) {
  return <Diagram chart={chart} />;
}
