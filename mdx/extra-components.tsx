// Docs components beyond the core set (callouts, steps, tabs, cards): thin
// adapters that give the @mintlify/components primitives the props Mintlify's
// own renderer supplies, so MDX written for Mintlify renders unchanged.
"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Badge,
  Color,
  Danger,
  Expandable,
  Frame,
  Icon,
  Panel,
  Property,
  Tile,
  Tooltip as BaseTooltip,
  Tree,
  Update,
} from "@mintlify/components";

export { Badge, Danger, Expandable, Icon, Panel, Tile, Tree };

export function Tooltip({
  tip,
  headline,
  cta,
  href,
  children,
}: {
  tip?: string;
  headline?: string;
  cta?: string;
  href?: string;
  children?: ReactNode;
}) {
  if (!tip) throw new Error('<Tooltip> needs a "tip" prop with the tooltip text.');
  return (
    <BaseTooltip description={tip} title={headline} cta={cta} href={href}>
      {children}
    </BaseTooltip>
  );
}

export const ColorRoot = Color;
export const ColorRow = Color.Row;
export const ColorItem = Color.Item;

export function Column({ children }: { children?: ReactNode }) {
  return <div>{children}</div>;
}

export { Prompt } from "./prompt";

export const TreeRoot = Tree;
export const TreeFolder = Tree.Folder;
export const TreeFile = Tree.File;

export function FramedContent({
  caption,
  children,
  className,
  style,
}: {
  caption?: string;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Frame as="div" className={className ?? ""} style={style ?? {}} description={caption}>
      {children}
    </Frame>
  );
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function UpdateEntry({
  label,
  description,
  tags,
  children,
}: {
  label: string;
  description?: string;
  tags?: string[];
  children?: ReactNode;
}) {
  return (
    <Update id={slugify(label)} label={label} description={description} tags={tags} isVisible>
      {children}
    </Update>
  );
}

type FieldProps = {
  path?: string;
  query?: string;
  body?: string;
  header?: string;
  name?: string;
  type?: string;
  default?: unknown;
  required?: boolean;
  deprecated?: boolean;
  pre?: string[];
  post?: string[];
  children?: ReactNode;
};

export function ParamField({ path, query, body, header, name, children, type, ...rest }: FieldProps) {
  const located = [
    ["path", path],
    ["query", query],
    ["body", body],
    ["header", header],
  ].find(([, value]) => value !== undefined);
  const fieldName = located?.[1] ?? name;
  if (fieldName === undefined) {
    throw new Error("<ParamField> needs one of path, query, body, header or name.");
  }
  return (
    <Property name={fieldName} location={located?.[0]} type={type ?? ""} {...rest}>
      {children}
    </Property>
  );
}

export function ResponseField({ name, children, type, ...rest }: FieldProps) {
  if (name === undefined) {
    throw new Error("<ResponseField> needs a name.");
  }
  return (
    <Property name={name} type={type ?? ""} {...rest}>
      {children}
    </Property>
  );
}

export function Visibility({ children, ...props }: { for?: string; children?: ReactNode }) {
  if (props.for !== "humans" && props.for !== "agents") {
    throw new Error('<Visibility> needs for="humans" or for="agents".');
  }
  return props.for === "humans" ? <>{children}</> : null;
}

export function ExampleBlock({ children }: { children?: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setSlot(document.getElementById("api-example-slot"));
  }, []);
  return (
    <>
      <div className={slot ? "my-4 xl:hidden" : "my-4"}>{children}</div>
      {slot && createPortal(<div className="mb-4">{children}</div>, slot)}
    </>
  );
}
