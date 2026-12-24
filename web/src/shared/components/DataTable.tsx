import type { ReactNode } from "react";

type DataTableProps = {
  /** What the table lists, for screen readers. */
  caption: string;
  columnTitles: string[];
  /** The rows: `<tr>` with a `<td>` for each column. */
  children: ReactNode;
};

/** A table that scrolls sideways inside its frame, so that the page never does. */
export function DataTable({ caption, columnTitles, children }: DataTableProps) {
  return (
    <section
      aria-label={caption}
      className="overflow-x-auto rounded-panel border border-line bg-surface"
      // Focusable, so that it can be scrolled with the keyboard.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
    >
      <table className="w-full text-left [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_tr]:border-b [&_tr]:border-line [&_tr:last-child]:border-0">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line text-sm text-ink-soft">
          <tr>
            {columnTitles.map((columnTitle) => (
              <th key={columnTitle} className="font-medium whitespace-nowrap" scope="col">
                {columnTitle}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </section>
  );
}
