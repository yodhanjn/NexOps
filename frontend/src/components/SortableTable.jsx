import { useMemo, useState } from "react";
import { sortRows } from "../utils/formatters";

export default function SortableTable({
  title,
  subtitle,
  rows,
  columns,
  rowKey,
  defaultSortKey,
  defaultSortDirection = "desc",
  footer,
}) {
  const [sortConfig, setSortConfig] = useState({
    key: defaultSortKey || columns[0]?.key,
    direction: defaultSortDirection,
  });

  const sortedRows = useMemo(
    () => sortRows(rows, sortConfig.key, sortConfig.direction),
    [rows, sortConfig]
  );

  function handleSort(key) {
    setSortConfig((current) => {
      if (current.key === key) {
        return {
          key,
          direction: current.direction === "desc" ? "asc" : "desc",
        };
      }
      return { key, direction: key === columns[0]?.key ? "asc" : "desc" };
    });
  }

  return (
    <div className="table-card">
      {(title || subtitle) && (
        <div className="table-card-header">
          <div>
            {title && <h3 className="chart-title">{title}</h3>}
            {subtitle && <p className="chart-subtitle">{subtitle}</p>}
          </div>
          <span className="table-sub-badge tabular">
            {rows.length} {rows.length === 1 ? "row" : "rows"}
          </span>
        </div>
      )}

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((column) => {
                const isActive = sortConfig.key === column.key;
                const arrow = isActive
                  ? sortConfig.direction === "asc"
                    ? "▲"
                    : "▼"
                  : "⇅";
                return (
                  <th
                    key={column.key}
                    className={column.align === "right" ? "align-right" : ""}
                  >
                    {column.sortable === false ? (
                      column.label
                    ) : (
                      <button
                        type="button"
                        className="sort-button"
                        onClick={() => handleSort(column.key)}
                        aria-label={`Sort by ${column.label}`}
                      >
                        {column.label}
                        <span
                          className={`sort-indicator ${
                            isActive ? "sort-indicator--active" : ""
                          }`}
                          aria-hidden="true"
                        >
                          {arrow}
                        </span>
                      </button>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {sortedRows.map((row) => (
              <tr key={row[rowKey]}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`${column.align === "right" ? "align-right tabular" : ""} ${
                      column.cellClassName || ""
                    }`.trim()}
                  >
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>

          {footer && <tfoot>{footer}</tfoot>}
        </table>
      </div>
    </div>
  );
}
