import { useMemo } from "react";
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
  SERIES_PALETTE,
  formatCompact,
  formatCurrency,
  formatLatency,
  formatNumber,
  formatPercent,
} from "../utils/formatters";

export default function ServiceAnalytics({ services, summary }) {
  const byRequests = useMemo(
    () => [...services].sort((a, b) => b.total_requests - a.total_requests),
    [services]
  );
  const byErrors = useMemo(
    () => [...services].sort((a, b) => b.total_errors - a.total_errors),
    [services]
  );
  const byErrorRate = useMemo(
    () => [...services].sort((a, b) => b.error_rate_percentage - a.error_rate_percentage),
    [services]
  );
  const byCost = useMemo(
    () => [...services].sort((a, b) => b.total_reported_cost_usd - a.total_reported_cost_usd),
    [services]
  );
  const byLatency = useMemo(
    () =>
      [...services]
        .filter((s) => s.average_daily_p95_ms !== null)
        .sort((a, b) => b.average_daily_p95_ms - a.average_daily_p95_ms),
    [services]
  );

  const highestErrorRateService = byErrorRate[0]?.service || null;
  const chartHeight = Math.max(240, services.length * 36 + 44);

  const tableColumns = [
    {
      key: "service",
      label: "Service",
      render: (row) => (
        <div>
          <div className="table-primary-cell">{row.service}</div>
          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "3px" }}>
            {row.regions.map((r) => (
              <span key={r} className="table-sub-badge">
                {r}
              </span>
            ))}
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
            {formatPercent(row.share_of_requests_pct, 1)}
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
            row.service === highestErrorRateService && services.length > 1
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
          <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            {formatPercent(row.share_of_cost_pct, 1)} share
          </div>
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
      render: (row) => (
        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span>{formatNumber(row.total_records)}</span>
          {row.negative_cost_records > 0 && (
            <span className="flag-pill" title="Contains negative cost record(s)">
              -$
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <section id="services" className="dashboard-section">
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Section C · Service Analytics</span>
          <h2>Service-Level Usage, Reliability & Cost</h2>
          <p className="section-description">
            Normalized service names (trimmed and lowercased) are used for analytical
            grouping. Original casing variations and conflicting records remain preserved
            and itemized in Section E.
          </p>
        </div>
      </div>

      {/* Request distribution stacked bar */}
      {byRequests.length > 0 && (
        <div className="chart-card chart-card--full">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Traffic Distribution Across Services</h3>
              <p className="chart-subtitle">
                Proportional share of total requests ({formatNumber(summary.total_requests)} total)
              </p>
            </div>
          </div>
          <div className="distribution-bar" role="img" aria-label="Service request share distribution">
            {byRequests.map((svc, idx) => (
              <div
                key={svc.service}
                className="distribution-segment"
                style={{
                  width: `${Math.max(svc.share_of_requests_pct, 0.2)}%`,
                  backgroundColor: SERIES_PALETTE[idx % SERIES_PALETTE.length],
                }}
                title={`${svc.service}: ${formatNumber(svc.total_requests)} (${formatPercent(
                  svc.share_of_requests_pct,
                  2
                )})`}
              />
            ))}
          </div>
          <div className="distribution-legend">
            {byRequests.map((svc, idx) => (
              <div className="distribution-legend-item" key={svc.service}>
                <span className="distribution-legend-left">
                  <span
                    className="series-toggle-swatch"
                    style={{ backgroundColor: SERIES_PALETTE[idx % SERIES_PALETTE.length] }}
                  />
                  <span>{svc.service}</span>
                </span>
                <span className="distribution-legend-value tabular">
                  {formatPercent(svc.share_of_requests_pct, 1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Requests & Errors */}
      <div className="chart-grid-2">
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Requests by Service</h3>
              <p className="chart-subtitle">Total request volume per normalized service</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byRequests}
                layout="vertical"
                margin={{ top: 4, right: 64, left: 6, bottom: 4 }}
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
                  dataKey="service"
                  width={112}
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
                <Bar dataKey="total_requests" name="Requests" fill="#2563eb" radius={[0, 4, 4, 0]}>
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
              <h3 className="chart-title">Errors by Service</h3>
              <p className="chart-subtitle">Total failed requests per normalized service</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byErrors}
                layout="vertical"
                margin={{ top: 4, right: 60, left: 6, bottom: 4 }}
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
                  dataKey="service"
                  width={112}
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
                    formatter={formatCompact}
                    style={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Error Rate, Cost, Latency */}
      <div className="chart-grid-3">
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Error Rate by Service</h3>
              <p className="chart-subtitle">Aggregated errors ÷ requests (%)</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byErrorRate}
                layout="vertical"
                margin={{ top: 4, right: 54, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `${v}%`}
                  stroke="#64748b"
                  fontSize={11}
                />
                <YAxis
                  type="category"
                  dataKey="service"
                  width={106}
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
                      key={item.service}
                      fill={idx === 0 && services.length > 1 ? "#dc2626" : "#64748b"}
                    />
                  ))}
                  <LabelList
                    dataKey="error_rate_percentage"
                    position="right"
                    formatter={(v) => formatPercent(v, 2)}
                    style={{ fontSize: 10, fill: "#334155", fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Reported Cost by Service</h3>
              <p className="chart-subtitle">Total reported cost_usd (USD)</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byCost}
                layout="vertical"
                margin={{ top: 4, right: 60, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatCurrency(v, { compact: true, decimals: 0 })}
                  stroke="#64748b"
                  fontSize={11}
                />
                <YAxis
                  type="category"
                  dataKey="service"
                  width={106}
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
                    style={{ fontSize: 10, fill: "#334155", fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Avg Daily p95 by Service</h3>
              <p className="chart-subtitle">Mean of available daily p95 values (ms)</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: chartHeight }}>
            {byLatency.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={byLatency}
                  layout="vertical"
                  margin={{ top: 4, right: 60, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `${v}ms`}
                    stroke="#64748b"
                    fontSize={11}
                  />
                  <YAxis
                    type="category"
                    dataKey="service"
                    width={106}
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
                      style={{ fontSize: 10, fill: "#334155", fontWeight: 600 }}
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
        </div>
      </div>

      {/* Service Comparison Table */}
      <SortableTable
        title="Service Performance Comparison"
        subtitle="Sortable comparison across all normalized services. Click headers to reorder."
        rows={services}
        columns={tableColumns}
        rowKey="service"
        defaultSortKey="total_requests"
        defaultSortDirection="desc"
        footer={
          <tr>
            <td>Total ({services.length} services)</td>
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
