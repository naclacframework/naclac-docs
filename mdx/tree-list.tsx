// Turns the nested Markdown list written inside <Tree>/<FileTree> into the
// Tree.Folder / Tree.File elements the tree component renders.

import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { TreeFile, TreeFolder } from "./extra-components";

type ElementProps = { children?: ReactNode };

function isElementOf(node: ReactNode, tag: string): node is ReactElement<ElementProps> {
  return isValidElement(node) && node.type === tag;
}

function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (isValidElement<ElementProps>(node)) return Children.toArray(node.props.children).map(plainText).join("");
  return "";
}

function entry(item: ReactElement<ElementProps>, key: number): ReactElement {
  const parts = Children.toArray(item.props.children);
  const nested = parts.find((part): part is ReactElement<ElementProps> => isElementOf(part, "ul"));
  const label = parts
    .filter((part) => part !== nested)
    .map(plainText)
    .join("")
    .trim();
  const isFolder = nested !== undefined || label.endsWith("/");
  const name = label.replace(/\/$/, "");
  if (name === "") throw new Error("<Tree> list item has no name.");
  if (!isFolder) return <TreeFile key={key} name={name} />;
  return (
    <TreeFolder key={key} name={name} defaultOpen={nested !== undefined}>
      {nested ? listEntries(nested) : null}
    </TreeFolder>
  );
}

function listEntries(list: ReactElement<ElementProps>): ReactElement[] {
  return Children.toArray(list.props.children)
    .filter((child): child is ReactElement<ElementProps> => isElementOf(child, "li"))
    .map(entry);
}

/**
 * Returns the tree entries for children that are one Markdown list, or the
 * children unchanged when they are already Tree.Folder / Tree.File elements.
 */
export function treeChildren(children: ReactNode): ReactNode {
  const parts = Children.toArray(children).filter((child) => !(typeof child === "string" && child.trim() === ""));
  if (parts.length === 1 && isElementOf(parts[0], "ul")) return listEntries(parts[0]);
  return children;
}
