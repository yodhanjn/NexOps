import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartTooltip from "./ChartTooltip";
import SortableTable from "./SortableTable";
import {
  formatCompact,
  formatCurrency,
  formatLatency,
  formatNumber,
  formatPercent,
  getSeriesColor,
} from "../utils/formatters";

const MATRIX_METRICS = [
  {
    key: "total_requests",
    label: "Requests",
    format: (v) => formatCompact(v),
    formatFull: (v) => formatNumber(v),
    unitLabel: "Request volume",
    colorRgb: "37, 99, 235",
  },
  {
    key: "error_rate_percentage",
    label: "Error Rate",
    format: (v) => formatPercent(v, 2),
    formatFull: (v) => formatPercent(v, 3),
    unitLabel: "Aggregated error rate (%)",
    colorRgb: "220, 38, 38",
  },
  {
    key: "total_errors",
    label: "Errors",
    format: (v) => formatCompact(v),
    formatFull: (v) => formatNumber(v),
    unitLabel: "Total errors",
    colorRgb: "217, 119, 6",
  },
  {
    key: "total_reported_cost_usd",
    label: "Cost (USD)",
    format: (v) => formatCurrency(v, { compact: true }),
    formatFull: (v) => formatCurrency(v),
    unitLabel: "Reported cost (USD)",
    colorRgb: "15, 118, 110",
  },
  {
    key: "average_daily_p95_ms",
    label: "Avg p95",
    format: (v) => formatLatency(v, 0),
    formatFull: (v) => formatLatency(v, 2),
    unitLabel: "Avg daily p95 latency (ms)",
    colorRgb: "79, 70, 229",
  },
];

function getCellStyle(value, minVal, maxVal, colorRgb) {
  if (value === null || value === undefined || maxVal === null) {
    return {};
  }
  const span = maxVal - minVal;
  const ratio = span > 0 ? Math.max(0, Math.min(1, (value - minVal) / span)) : 0.6;
  const alpha = 0.1 + ratio * 0.72;
  const isDarkText = alpha < 0.52;
  return {
    backgroundColor: `rgba(${colorRgb}, ${alpha.toFixed(3)})`,
    color: isDarkText ? "#0f172a" : "#ffffff",
  };
}

export default function RegionalAnalytics({ regions, matrix, summary }) {
  const [matrixMetricKey, setMatrixMetricKey] = useState("total_requests");

  const activeMetric =
    MATRIX_METRICS.find((m) => m.key === matrixMetricKey) || MATRIX_METRICS[0];

  const byRequests = useMemo(
    () => [...regions].sort((a, b) => b.total_requests - a.total_requests),
    [regions]
  );
  const byErrors = useMemo(
    () => [...regions].sort((a, b) => b.total_errors - a.total_errors),
    [regions]
  );
  const byErrorRate = useMemo(
    () => [...regions].sort((a, b) => b.error_rate_percentage - a.error_rate_percentage),
    [regions]
  );
  const byCost = useMemo(
    () => [...regions].sort((a, b) => b.total_reported_cost_usd - a.total_reported_cost_usd),
    [regions]
  );
  const byLatency = useMemo(
    () =>
      [...regions]
        .filter((r) => r.average_daily_p95_ms !== null)
        .sort((a, b) => b.average_daily_p95_ms - a.average_daily_p95_ms),
    [regions]
  );

  const highestErrorRateRegion = byErrorRate[0]?.region || null;

  const matrixLookup = useMemo(() => {
    const map = new Map();
    if (!matrix?.cells) return map;
    for (const cell of matrix.cells) {
      map.set(`${cell.region}::${cell.service}`, cell);
    }
    return map;
  }, [matrix]);

  const metricBounds = useMemo(() => {
    if (!matrix?.cells) return { min: 0, max: 0 };
    const values = matrix.cells
      .filter((c) => c.available && c[activeMetric.key] !== null && c[activeMetric.key] !== undefined)
      .map((c) => Number(c[activeMetric.key]));
    if (values.length === 0) return { min: 0, max: null };
    return {
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }, [matrix, activeMetric]);

  const missingLatencyRegions = regions.filter((r) => r.missing_latency_records > 0);
  const negativeCostRegions = regions.filter((r) => r.negative_cost_records > 0);
  const chartHeight = Math.max(200, regions.length * 46 + 44);
  const availableComboCount = matrix?.cells?.filter((c) => c.available).length || 0;
  const totalComboCount = matrix?.cells?.length || 0;

  const tableColumns = [
    {
      key: "region",
      label: "Region",
      render: (row) => (
        <div>
          <div className="table-primary-cell">{row.region}</div>
          <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            {row.services.length} {row.services.length === 1 ? "service" : "services"}
          </div>
        </div>
      ),
    },
    {
      key: "total_requests",
      label: "Requests",
      align: "right",
      render: (row) => (
        <div>
          <div>{formatNumber(row.total_requests)}</div>
          <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            {formatPercent(row.share_of_requests_pct, 1)} share
          </div>
        </div>
      ),
    },
    {
      key: "total_errors",
      label: "Errors",
      align: "right",
      render: (row) => formatNumber(row.total_errors),
    },
    {
      key: "error_rate_percentage",
      label: "Error Rate",
      align: "right",
      render: (row) => (
        <span
          className={`rate-pill ${
            row.region === highestErrorRateRegion && regions.length > 1
              ? "rate-pill--elevated"
              : "rate-pill--normal"
          }`}
        >
          {formatPercent(row.error_rate_percentage, 3)}
        </span>
      ),
    },
    {
      key: "total_reported_cost_usd",
      label: "Reported Cost",
      align: "right",
      render: (row) => (
        <div>
          <div>{formatCurrency(row.total_reported_cost_usd)}</div>
          {row.negative_cost_records > 0 && (
            <span className="flag-pill">
              {row.negative_cost_records} negative
            </span>
          )}
        </div>
      ),
    },
    {
      key: "average_daily_p95_ms",
      label: "Avg Daily p95",
      align: "right",
      render: (row) => (
        <div>
          <div>{formatLatency(row.average_daily_p95_ms, 2)}</div>
          <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            n={row.latency_observations}
            {row.missing_latency_records > 0
              ? ` (${row.missing_latency_records} missing)`
              : ""}
          </div>
        </div>
      ),
    },
    {
      key: "total_records",
      label: "Records",
      align: "right",
      render: (row) => formatNumber(row.total_records),
    },
  ];

  return (
    <section id="regional" className="dashboard-section">
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Section B · Regional Analytics</span>
          <h2>Performance & Cost by Cloud Region</h2>
          <p className="section-description">
            Regional comparison across traffic volume, error concentration, volume-weighted
            error rate, reported cost, and average available daily p95 latency. All{" "}
            {regions.length} regions present in the filtered dataset are represented.
          </p>
        </div>
      </div>

      {/* Row 1: Requests & Errors */}
      <div className="chart-grid-2">
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Requests by Region</h3>
              <p className="chart-subtitle">
                Total reported request volume sorted descending (horizontal comparison)
              </p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byRequests}
                layout="vertical"
                margin={{ top: 6, right: 64, left: 10, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={formatCompact}
                  stroke="#64748b"
                  fontSize={12}
                />
                <YAxis
                  type="category"
                  dataKey="region"
                  width={118}
                  stroke="#334155"
                  fontSize={12}
                />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  content={
                    <ChartTooltip
                      valueFormatter={(val, _, entry) =>
                        `${formatNumber(val)} (${formatPercent(
                          entry.payload.share_of_requests_pct,
                          1
                        )})`
                      }
                    />
                  }
                />
                <Bar dataKey="total_requests" name="Requests" radius={[0, 4, 4, 0]}>
                  {byRequests.map((item, idx) => (
                    <Cell key={item.region} fill={getSeriesColor(item.region, idx)} />
                  ))}
                  <LabelList
                    dataKey="total_requests"
                    position="right"
                    formatter={formatCompact}
                    style={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Errors by Region</h3>
              <p className="chart-subtitle">
                Absolute failed request count per region sorted descending
              </p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byErrors}
                layout="vertical"
                margin={{ top: 6, right: 60, left: 10, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={formatCompact}
                  stroke="#64748b"
                  fontSize={12}
                />
                <YAxis
                  type="category"
                  dataKey="region"
                  width={118}
                  stroke="#334155"
                  fontSize={12}
                />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  content={<ChartTooltip valueFormatter={(val) => formatNumber(val)} />}
                />
                <Bar dataKey="total_errors" name="Errors" fill="#d97706" radius={[0, 4, 4, 0]}>
                  <LabelList
                    dataKey="total_errors"
                    position="right"
                    formatter={formatNumber}
                    style={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Error Rate, Cost, Latency */}
      <div className="chart-grid-3">
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Error Rate by Region</h3>
              <p className="chart-subtitle">
                Aggregated errors ÷ aggregated requests (%)
              </p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byErrorRate}
                layout="vertical"
                margin={{ top: 6, right: 56, left: 4, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `${v}%`}
                  stroke="#64748b"
                  fontSize={12}
                />
                <YAxis
                  type="category"
                  dataKey="region"
                  width={112}
                  stroke="#334155"
                  fontSize={11}
                />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  content={
                    <ChartTooltip valueFormatter={(val) => formatPercent(val, 3)} />
                  }
                />
                <Bar dataKey="error_rate_percentage" name="Error Rate" radius={[0, 4, 4, 0]}>
                  {byErrorRate.map((item, idx) => (
                    <Cell
                      key={item.region}
                      fill={idx === 0 && regions.length > 1 ? "#dc2626" : "#64748b"}
                    />
                  ))}
                  <LabelList
                    dataKey="error_rate_percentage"
                    position="right"
                    formatter={(v) => formatPercent(v, 2)}
                    style={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-disclosure">
            {highestErrorRateRegion && regions.length > 1
              ? `${highestErrorRateRegion} has the highest relative rate in this view. No arbitrary SLA threshold is applied.`
              : "Computed from summed regional errors divided by summed regional requests."}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Reported Cost by Region</h3>
              <p className="chart-subtitle">Total reported cost_usd in USD</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byCost}
                layout="vertical"
                margin={{ top: 6, right: 64, left: 4, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatCurrency(v, { compact: true, decimals: 0 })}
                  stroke="#64748b"
                  fontSize={12}
                />
                <YAxis
                  type="category"
                  dataKey="region"
                  width={112}
                  stroke="#334155"
                  fontSize={11}
                />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  content={
                    <ChartTooltip valueFormatter={(val) => formatCurrency(val)} />
                  }
                />
                <Bar
                  dataKey="total_reported_cost_usd"
                  name="Reported Cost"
                  fill="#0f766e"
                  radius={[0, 4, 4, 0]}
                >
                  <LabelList
                    dataKey="total_reported_cost_usd"
                    position="right"
                    formatter={(v) => formatCurrency(v, { compact: true, decimals: 0 })}
                    style={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-disclosure">
            {negativeCostRegions.length > 0
              ? `Includes negative cost entry in ${negativeCostRegions
                  .map((r) => `${r.region} (${r.negative_cost_records})`)
                  .join(", ")}.`
              : "No negative cost records in the active regional filter."}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Avg Daily p95 Latency by Region</h3>
              <p className="chart-subtitle">Mean of available daily p95 values (ms)</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            {byLatency.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={byLatency}
                  layout="vertical"
                  margin={{ top: 6, right: 64, left: 4, bottom: 6 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `${v}ms`}
                    stroke="#64748b"
                    fontSize={12}
                  />
                  <YAxis
                    type="category"
                    dataKey="region"
                    width={112}
                    stroke="#334155"
                    fontSize={11}
                  />
                  <Tooltip
                    cursor={{ fill: "#f1f5f9" }}
                    content={
                      <ChartTooltip
                        valueFormatter={(val, _, entry) =>
                          `${formatLatency(val, 2)} (n=${entry.payload.latency_observations})`
                        }
                      />
                    }
                  />
                  <Bar
                    dataKey="average_daily_p95_ms"
                    name="Avg Daily p95"
                    fill="#4f46e5"
                    radius={[0, 4, 4, 0]}
                  >
                    <LabelList
                      dataKey="average_daily_p95_ms"
                      position="right"
                      formatter={(v) => `${Math.round(v)} ms`}
                      style={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="state-panel" style={{ padding: "24px 12px", marginTop: 0 }}>
                <p style={{ marginBottom: 0 }}>No non-null latency observations available.</p>
              </div>
            )}
          </div>
          <div className="chart-disclosure">
            {missingLatencyRegions.length > 0
              ? `Excludes missing p95 in ${missingLatencyRegions
                  .map((r) => `${r.region} (${r.missing_latency_records})`)
                  .join(", ")}. Not an aggregate percentile.`
              : "Mean of daily reported p95 observations (not a pooled percentile)."}
          </div>
        </div>
      </div>

      {/* Region × Service Performance Matrix */}
      {matrix && matrix.regions.length > 0 && matrix.services.length > 0 && (
        <div className="chart-card chart-card--full">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Region × Service Performance Matrix</h3>
              <p className="chart-subtitle">
                {activeMetric.unitLabel} across deployed region-service pairs. Unprovisioned
                combinations are marked as unavailable (—), not zero.
              </p>
            </div>
            <div className="segmented-control" role="tablist" aria-label="Matrix metric">
              {MATRIX_METRICS.map((metric) => (
                <button
                  key={metric.key}
                  type="button"
                  role="tab"
                  aria-selected={matrixMetricKey === metric.key}
                  className={`segmented-btn ${
                    matrixMetricKey === metric.key ? "segmented-btn--active" : ""
                  }`}
                  onClick={() => setMatrixMetricKey(metric.key)}
                >
                  {metric.label}
                </button>
              ))}
            </div>
          </div>

          <div className="matrix-scroll">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th>Region \ Service</th>
                  {matrix.services.map((svc) => (
                    <th key={svc}>{svc}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.regions.map((reg) => (
                  <tr key={reg}>
                    <th scope="row" className="matrix-row-header">
                      {reg}
                    </th>
                    {matrix.services.map((svc) => {
                      const cell = matrixLookup.get(`${reg}::${svc}`);
                      if (!cell || !cell.available) {
                        return (
                          <td
                            key={svc}
                            className="matrix-cell matrix-cell--unavailable"
                            title={`${reg} × ${svc}: No records in dataset (unavailable combination)`}
                          >
                            —
                          </td>
                        );
                      }

                      const value = cell[activeMetric.key];
                      const style = getCellStyle(
                        value,
                        metricBounds.min,
                        metricBounds.max,
                        activeMetric.colorRgb
                      );
                      const tooltip = [
                        `${reg} × ${svc}`,
                        `Records: ${cell.total_records}`,
                        `Requests: ${formatNumber(cell.total_requests)}`,
                        `Errors: ${formatNumber(cell.total_errors)}`,
                        `Error rate: ${formatPercent(cell.error_rate_percentage, 3)}`,
                        `Cost: ${formatCurrency(cell.total_reported_cost_usd)}`,
                        `Avg daily p95: ${formatLatency(cell.average_daily_p95_ms, 2)} (n=${cell.latency_observations})`,
                      ].join("\n");

                      return (
                        <td
                          key={svc}
                          className="matrix-cell matrix-cell--available tabular"
                          style={style}
                          title={tooltip}
                        >
                          <div className="matrix-cell-primary">
                            {value === null || value === undefined
                              ? "N/A"
                              : activeMetric.format(value)}
                          </div>
                          <div className="matrix-cell-sub">
                            {cell.total_records} rec
                            {cell.missing_latency_records > 0 ? " · !p95" : ""}
                            {cell.negative_cost_records > 0 ? " · -$ " : ""}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="matrix-legend">
            <div className="matrix-legend-group">
              <span className="matrix-swatch-scale">
                <span>
                  Low (
                  {metricBounds.max !== null
                    ? activeMetric.format(metricBounds.min)
                    : "N/A"}
                  )
                </span>
                <span
                  className="matrix-gradient-bar"
                  style={{
                    background: `linear-gradient(to right, rgba(${activeMetric.colorRgb}, 0.1), rgba(${activeMetric.colorRgb}, 0.82))`,
                  }}
                />
                <span>
                  High (
                  {metricBounds.max !== null
                    ? activeMetric.format(metricBounds.max)
                    : "N/A"}
                  )
                </span>
              </span>
              <span className="matrix-swatch-scale">
                <span className="matrix-unavailable-swatch" />
                <span>Unavailable combination ({totalComboCount - availableComboCount} cells)</span>
              </span>
            </div>
            <span className="tabular">
              {availableComboCount} of {totalComboCount} region-service pairs active · Hover any cell for exact metrics
            </span>
          </div>
        </div>
      )}

      {/* Regional Performance Table */}
      <SortableTable
        title="Regional Performance Summary"
        subtitle="Click any column header to sort. Error rate is aggregated (errors ÷ requests)."
        rows={regions}
        columns={tableColumns}
        rowKey="region"
        defaultSortKey="total_requests"
        defaultSortDirection="desc"
        footer={
          <tr>
            <td>Total ({regions.length} regions)</td>
            <td className="align-right tabular">{formatNumber(summary.total_requests)}</td>
            <td className="align-right tabular">{formatNumber(summary.total_errors)}</td>
            <td className="align-right tabular">
              {formatPercent(summary.error_rate_percentage, 3)}
            </td>
            <td className="align-right tabular">
              {formatCurrency(summary.total_reported_cost_usd)}
            </td>
            <td className="align-right tabular">
              {formatLatency(summary.average_daily_p95_ms, 2)}
            </td>
            <td className="align-right tabular">{formatNumber(summary.total_records)}</td>
          </tr>
        }
      />
    </section>
  );
}
