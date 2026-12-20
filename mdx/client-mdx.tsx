// Renders a page whose MDX defines its own React components (`export const
// Chart = () => ...`) in the visitor's browser: such components use hooks and
// event handlers, which cannot run in the server render used for other pages.
"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { MDXClient } from "next-mdx-remote-client/csr";
import {
  Accordion,
  AccordionGroup,
  Card,
  CardGroup,
  Check,
  H2,
  H3,
  Info,
  MintTable,
  Note,
  StepItem,
  Steps,
  TabItem,
  Tabs,
  Tip,
  Warning,
} from "./mdx-components";
import { CodeGroup, Pre } from "./code-blocks";
import { ApiEndpoint, ApiSection } from "./api-components";
import { ApiResponseItem, ApiResponses } from "./api-response";
import { Table as DocsTable } from "./table-component";
import { treeChildren } from "./tree-list";
import {
  Badge,
  Column,
  ColorItem,
  ColorRoot,
  ColorRow,
  Danger,
  ExampleBlock,
  Expandable,
  FramedContent,
  Icon,
  Panel,
  ParamField,
  Prompt,
  ResponseField,
  Tile,
  Tooltip,
  TreeFile,
  TreeFolder,
  TreeRoot,
  UpdateEntry,
  Visibility,
} from "./extra-components";

const Tree = Object.assign(
  ({ children, ...props }: ComponentProps<typeof TreeRoot>) => (
    <TreeRoot {...props}>{treeChildren(children)}</TreeRoot>
  ),
  { Folder: TreeFolder, File: TreeFile }
);

const Color = Object.assign((props: ComponentProps<typeof ColorRoot>) => <ColorRoot {...props} />, {
  Row: ColorRow,
  Item: ColorItem,
});

const SCOPE = { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState };

function MdxError({ error }: { error: Error }) {
  return (
    <div role="alert" className="my-4 rounded-xl border border-red-300 p-4 text-sm text-red-700 dark:border-red-500/40 dark:text-red-300">
      This page could not be rendered: {error.message}
    </div>
  );
}

export function ClientMdx({
  compiledSource,
  frontmatter,
  iconLibrary,
  theme,
}: {
  compiledSource: string;
  frontmatter: Record<string, unknown>;
  iconLibrary: string;
  theme: string;
}) {
  const components = useMemo(
    () => ({
      Accordion,
      AccordionGroup,
      ApiEndpoint,
      ApiResponseItem,
      ApiResponses,
      ApiSection,
      Card: (props: any) => <Card iconLibrary={iconLibrary} {...props} />,
      CardGroup,
      CodeGroup,
      Columns: CardGroup,
      Column,
      Color,
      Prompt,
      Table: DocsTable,
      Steps,
      Step: StepItem,
      Tabs,
      Tab: TabItem,
      Note,
      Info,
      Tip,
      Warning,
      Check,
      Danger,
      Badge,
      Expandable,
      Frame: FramedContent,
      Icon: (props: any) => <Icon iconLibrary={iconLibrary} {...props} />,
      Panel,
      ParamField,
      ResponseField,
      RequestExample: ExampleBlock,
      ResponseExample: ExampleBlock,
      Tile,
      Tooltip,
      Tree,
      FileTree: Tree,
      Update: UpdateEntry,
      Visibility,
      pre: Pre,
      h2: H2,
      h3: H3,
      table:
        theme === "mint"
          ? (props: ComponentProps<"table">) => (
              <MintTable>
                <table {...props} />
              </MintTable>
            )
          : (props: ComponentProps<"table">) => (
              <div className="table-scroll-container my-6 w-full max-w-full overflow-x-auto [overscroll-behavior-x:contain] [overscroll-behavior-y:auto] touch-pan-x touch-pan-y">
                <table {...props} />
              </div>
            ),
    }),
    [iconLibrary, theme]
  );

  return (
    <MDXClient
      compiledSource={compiledSource}
      frontmatter={frontmatter}
      scope={SCOPE}
      components={components}
      onError={MdxError}
    />
  );
}
