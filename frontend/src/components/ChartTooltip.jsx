export default function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter,
  extraNote,
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const displayLabel = labelFormatter ? labelFormatter(label, payload) : label;
  const noteText = extraNote ? extraNote(payload) : null;

  return (
    <div className="chart-tooltip">
      {displayLabel && <div className="chart-tooltip-label">{displayLabel}</div>}
      {payload.map((entry, idx) => {
        if (entry.value === null || entry.value === undefined) {
          return (
            <div className="chart-tooltip-row" key={`${entry.dataKey}-${idx}`}>
              <span className="chart-tooltip-name">
                <span
                  className="chart-tooltip-dot"
                  style={{ backgroundColor: entry.color || "#94a3b8" }}
                />
                {entry.name}
              </span>
              <span className="chart-tooltip-value tabular">N/A</span>
            </div>
          );
        }

        const formatted = valueFormatter
          ? valueFormatter(entry.value, entry.name, entry)
          : entry.value;

        return (
          <div className="chart-tooltip-row" key={`${entry.dataKey}-${idx}`}>
            <span className="chart-tooltip-name">
              <span
                className="chart-tooltip-dot"
                style={{ backgroundColor: entry.color || "#2563eb" }}
              />
              {entry.name}
            </span>
            <span className="chart-tooltip-value tabular">{formatted}</span>
          </div>
        );
      })}
      {noteText && <div className="chart-tooltip-note">{noteText}</div>}
    </div>
  );
}
