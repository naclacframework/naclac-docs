// Link columns of docs.json's footer.links, shown on the right of the footer.
import type { FooterColumn } from "@/content/nav";

export function FooterLinks({ columns }: { columns: FooterColumn[] }) {
  return (
    <div className="flex flex-wrap gap-x-12 gap-y-8" data-component-part="footer-links">
      {columns.map((column, index) => (
        <div key={column.header ?? index} className="flex flex-col gap-2 text-sm">
          {column.header && <p className="font-medium text-gray-900 dark:text-gray-200">{column.header}</p>}
          {column.items.map((item) => (
            <a
              key={item.href + item.label}
              href={item.href}
              className="text-gray-500 no-underline! hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
            >
              {item.label}
            </a>
          ))}
        </div>
      ))}
    </div>
  );
}
