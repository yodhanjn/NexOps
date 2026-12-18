import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartTooltip from "./ChartTooltip";
import {
  formatCompact,
  formatCurrency,
  formatDate,
  formatLatency,
  formatNumber,
  formatPercent,
  formatShortDate,
  getSeriesColor,
} from "../utils/formatters";

function MultiSeriesTrendChart({ title, subtitle, data, keys, disclosure }) {
  const [hiddenKeys, setHiddenKeys] = useState([]);

  function toggleKey(key) {
    setHiddenKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  return (
    <div className="chart-card">
      <div className="chart-card-header">
        <div>
          <h3 className="chart-title">{title}</h3>
          <p className="chart-subtitle">{subtitle}</p>
        </div>
        {hiddenKeys.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ height: 28, fontSize: 11, padding: "0 10px" }}
            onClick={() => setHiddenKeys([])}
          >
            Show all
          </button>
        )}
      </div>

      <div className="series-toggle-list" role="group" aria-label={`Toggle series for ${title}`}>
        {keys.map((key, idx) => {
          const isHidden = hiddenKeys.includes(key);
          const color = getSeriesColor(key, idx);
          return (
            <button
              key={key}
              type="button"
              className={`series-toggle-btn ${isHidden ? "series-toggle-btn--hidden" : ""}`}
              onClick={() => toggleKey(key)}
              aria-pressed={!isHidden}
            >
              <span className="series-toggle-swatch" style={{ backgroundColor: color }} />
              {key}
            </button>
          );
        })}
      </div>

      <div className="chart-body chart-body--tall" style={{ height: 290 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, left: 6, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              stroke="#64748b"
              fontSize={11}
              minTickGap={22}
            />
            <YAxis tickFormatter={formatCompact} stroke="#64748b" fontSize={11} />
            <Tooltip
              content={
                <ChartTooltip
                  labelFormatter={formatDate}
                  valueFormatter={(val) => formatNumber(val)}
                />
              }
            />
            {keys.map((key, idx) =>
              hiddenKeys.includes(key) ? null : (
                <Line
                  key={key}
                  type="monotone"
                  dataKey={key}
                  name={key}
                  stroke={getSeriesColor(key, idx)}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  connectNulls={false}
                />
              )
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {disclosure && <div className="chart-disclosure">{disclosure}</div>}
    </div>
  );
}

export default function TimeSeriesAnalytics({
  trends,
  regionTrends,
  serviceTrends,
  dataQuality,
}) {
  const missingLatencyDays = trends.filter((d) => d.missing_latency_records > 0);
  const negativeCostDays = trends.filter((d) => d.negative_cost_records > 0);
  const serviceGapNote =
    dataQuality?.service_date_gaps?.length > 0
      ? `Coverage gap detected in ${dataQuality.service_date_gaps
          .map((g) => `${g.service} (${g.missing_count} day)`)
          .join(", ")}. See Section E for details.`
      : "Missing daily observations render as gaps (not zero).";

  return (
    <section id="trends" className="dashboard-section">
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Section D · Time-Series Analytics</span>
          <h2>Daily Operational Trends</h2>
          <p className="section-description">
            Chronological single-axis charts separating requests, errors, error rate,
            reported cost, and average daily p95 latency to avoid misleading dual-axis
            scaling.
          </p>
        </div>
      </div>

      {/* Row 1: Requests & Errors */}
      <div className="chart-grid-2">
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Daily Request Volume</h3>
              <p className="chart-subtitle">Total reported requests per calendar day</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends} margin={{ top: 8, right: 16, left: 6, bottom: 8 }}>
                <defs>
                  <linearGradient id="requestsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.16} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  stroke="#64748b"
                  fontSize={11}
                  minTickGap={22}
                />
                <YAxis tickFormatter={formatCompact} stroke="#64748b" fontSize={11} />
                <Tooltip
                  content={
                    <ChartTooltip
                      labelFormatter={formatDate}
                      valueFormatter={(val) => `${formatNumber(val)} req`}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="requests"
                  name="Requests"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="url(#requestsFill)"
                  activeDot={{ r: 4 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Daily Error Volume</h3>
              <p className="chart-subtitle">Total failed requests per calendar day</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends} margin={{ top: 8, right: 16, left: 6, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  stroke="#64748b"
                  fontSize={11}
                  minTickGap={22}
                />
                <YAxis tickFormatter={formatCompact} stroke="#64748b" fontSize={11} />
                <Tooltip
                  content={
                    <ChartTooltip
                      labelFormatter={formatDate}
                      valueFormatter={(val) => `${formatNumber(val)} errors`}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="errors"
                  name="Errors"
                  stroke="#d97706"
                  strokeWidth={2}
                  dot={{ r: 2, fill: "#d97706" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Error Rate, Cost, Avg Daily p95 */}
      <div className="chart-grid-3">
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Daily Error Rate (%)</h3>
              <p className="chart-subtitle">Daily errors ÷ daily requests × 100</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends} margin={{ top: 8, right: 14, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  stroke="#64748b"
                  fontSize={11}
                  minTickGap={24}
                />
                <YAxis tickFormatter={(v) => `${v}%`} stroke="#64748b" fontSize={11} />
                <Tooltip
                  content={
                    <ChartTooltip
                      labelFormatter={formatDate}
                      valueFormatter={(val) => formatPercent(val, 3)}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="error_rate_percentage"
                  name="Error Rate"
                  stroke="#dc2626"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Daily Reported Cost (USD)</h3>
              <p className="chart-subtitle">Sum of reported cost_usd per day</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends} margin={{ top: 8, right: 14, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  stroke="#64748b"
                  fontSize={11}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={(v) => `$${v}`}
                  stroke="#64748b"
                  fontSize={11}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      labelFormatter={formatDate}
                      valueFormatter={(val) => formatCurrency(val)}
                      extraNote={(payload) =>
                        payload[0]?.payload?.negative_cost_records > 0
                          ? `Includes ${payload[0].payload.negative_cost_records} negative cost entry.`
                          : null
                      }
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="cost_usd"
                  name="Reported Cost"
                  stroke="#0f766e"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {negativeCostDays.length > 0 && (
            <div className="chart-disclosure">
              Negative cost entry included on{" "}
              {negativeCostDays.map((d) => formatDate(d.date)).join(", ")}.
            </div>
          )}
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h3 className="chart-title">Daily Avg p95 Latency (ms)</h3>
              <p className="chart-subtitle">Mean of reported daily p95 observations</p>
            </div>
          </div>
          <div className="chart-body" style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends} margin={{ top: 8, right: 14, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  stroke="#64748b"
                  fontSize={11}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={(v) => `${v}ms`}
                  stroke="#64748b"
                  fontSize={11}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      labelFormatter={formatDate}
                      valueFormatter={(val) => formatLatency(val, 2)}
                      extraNote={(payload) => {
                        const row = payload[0]?.payload;
                        return row?.missing_latency_records > 0
                          ? `${row.missing_latency_records} missing p95 excluded (n=${row.latency_observations}).`
                          : null;
                      }}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="average_daily_p95_ms"
                  name="Avg Daily p95"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {missingLatencyDays.length > 0 && (
            <div className="chart-disclosure">
              Missing p95 excluded on {missingLatencyDays.map((d) => formatDate(d.date)).join(", ")}.
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Multi-series Regional & Service Trends */}
      <div className="chart-grid-2">
        <MultiSeriesTrendChart
          title="Regional Request Trends"
          subtitle="Daily request volume by region. Click legend pills to isolate or hide series."
          data={regionTrends?.trends || []}
          keys={regionTrends?.keys || []}
          disclosure="Missing daily observations render as gaps (not zero)."
        />

        <MultiSeriesTrendChart
          title="Service Request Trends"
          subtitle="Daily request volume by normalized service. Click legend pills to isolate or hide series."
          data={serviceTrends?.trends || []}
          keys={serviceTrends?.keys || []}
          disclosure={serviceGapNote}
        />
      </div>
    </section>
  );
}
