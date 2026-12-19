// The <Table> docs component: Table.Header / Table.Body / Table.Row /
// Table.HeaderCell / Table.RowHeader / Table.Cell build a table in JSX, and
// wrapping a Markdown table in <Table> restyles that table.

import { Children, isValidElement, type ReactNode } from "react";

type Align = "start" | "center" | "end";
const ALIGNS = ["start", "center", "end"];

function checkAlign(part: string, align: string | undefined): Align | undefined {
  if (align !== undefined && !ALIGNS.includes(align)) {
    throw new Error(`<Table.${part}> align "${align}" is not supported. Use start, center or end.`);
  }
  return align as Align | undefined;
}

function TableHeader({ children }: { children?: ReactNode }) {
  return <thead>{children}</thead>;
}

function TableBody({ children }: { children?: ReactNode }) {
  return <tbody>{children}</tbody>;
}

function TableRow({ children }: { children?: ReactNode }) {
  return <tr>{children}</tr>;
}

function TableHeaderCell({ align, children }: { align?: string; children?: ReactNode }) {
  return (
    <th scope="col" style={{ textAlign: checkAlign("HeaderCell", align) }}>
      {children}
    </th>
  );
}

function TableRowHeader({ align, children }: { align?: string; children?: ReactNode }) {
  return (
    <th scope="row" style={{ textAlign: checkAlign("RowHeader", align) }}>
      {children}
    </th>
  );
}

function TableCell({ align, variant, children }: { align?: string; variant?: string; children?: ReactNode }) {
  if (variant !== undefined && variant !== "subtle" && variant !== "strong") {
    throw new Error(`<Table.Cell> variant "${variant}" is not supported. Use subtle or strong.`);
  }
  const tone =
    variant === "subtle"
      ? "text-gray-500 dark:text-gray-400"
      : variant === "strong"
        ? "font-semibold text-gray-900 dark:text-gray-100"
        : undefined;
  return (
    <td className={tone} style={{ textAlign: checkAlign("Cell", align) }}>
      {children}
    </td>
  );
}

export function Table({
  variant = "minimal",
  layout = "auto",
  "aria-label": label,
  children,
}: {
  variant?: string;
  layout?: string;
  "aria-label"?: string;
  children?: ReactNode;
}) {
  if (variant !== "minimal" && variant !== "grid") {
    throw new Error(`<Table> variant "${variant}" is not supported. Use minimal or grid.`);
  }
  if (layout !== "equal" && layout !== "auto") {
    throw new Error(`<Table> layout "${layout}" is not supported. Use equal or auto.`);
  }
  const buildsTable = Children.toArray(children).some(
    (child) => isValidElement(child) && (child.type === TableHeader || child.type === TableBody)
  );
  return (
    <div data-table-variant={variant} data-table-layout={layout}>
      {buildsTable ? (
        <div className="table-scroll-container my-6 w-full max-w-full overflow-x-auto">
          <table aria-label={label}>{children}</table>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

Table.Header = TableHeader;
Table.Body = TableBody;
Table.Row = TableRow;
Table.HeaderCell = TableHeaderCell;
Table.RowHeader = TableRowHeader;
Table.Cell = TableCell;
