import {
  formatCompact,
  formatCurrency,
  formatLatency,
  formatNumber,
  formatPercent,
} from "../utils/formatters";

export default function ExecutiveOverview({ summary, reconciliation }) {
  const latencyExcluded = summary.missing_latency_records || 0;
  const negativeCostCount = summary.negative_cost_records || 0;
  const duplicateCount = summary.duplicate_records || 0;
  const negativeCostTotal = summary.data_quality?.negative_cost_total_usd ?? 0;

  const avgDailyRequests =
    summary.unique_days > 0
      ? summary.total_requests / summary.unique_days
      : 0;
  const avgDailyCost =
    summary.unique_days > 0
      ? summary.total_reported_cost_usd / summary.unique_days
      : 0;

  const cards = [
    {
      label: "Total Requests",
      value: formatCompact(summary.total_requests),
      meta: `${formatNumber(summary.total_requests)} total · ${formatCompact(avgDailyRequests)}/day`,
      note: "Sum of reported requests across all filtered records.",
    },
    {
      label: "Total Errors",
      value: formatNumber(summary.total_errors),
      meta: `${formatNumber(
        Math.round(summary.total_errors / (summary.unique_days || 1))
      )}/day average`,
      note: "Sum of failed requests reported in filtered records.",
    },
    {
      label: "Overall Error Rate",
      value: formatPercent(summary.error_rate_percentage, 3),
      meta: "Total errors ÷ total requests × 100",
      note: "Volume-weighted ratio, not an average of daily rates.",
      accent: true,
    },
    {
      label: "Total Reported Cost",
      value: formatCurrency(summary.total_reported_cost_usd),
      meta: `${formatCurrency(avgDailyCost)}/day average`,
      note:
        negativeCostCount > 0
          ? `Includes ${negativeCostCount} negative cost ${
              negativeCostCount === 1 ? "entry" : "entries"
            } (${formatCurrency(negativeCostTotal)}).`
          : "Sum of reported cost_usd across filtered records.",
      warning: negativeCostCount > 0,
    },
    {
      label: "Average Daily p95",
      value: formatLatency(summary.average_daily_p95_ms, 2),
      meta: `${summary.latency_observations} of ${summary.total_records} records observed`,
      note:
        latencyExcluded > 0
          ? `Mean of reported daily p95 values (${latencyExcluded} missing excluded). Not an aggregate percentile.`
          : "Arithmetic mean of reported daily p95 observations. Not an aggregate percentile.",
      warning: latencyExcluded > 0,
    },
    {
      label: "Records Analysed",
      value: formatNumber(summary.total_records),
      meta: `${summary.unique_days} days · ${summary.unique_services} services · ${summary.unique_regions} regions`,
      note:
        duplicateCount > 0
          ? `Retains ${duplicateCount} exact duplicate ${
              duplicateCount === 1 ? "copy" : "copies"
            } (see Data Quality).`
          : "No exact duplicate records in filtered view.",
      warning: duplicateCount > 0,
    },
  ];

  const checks = reconciliation
    ? [
        { label: "Records", ok: reconciliation.records_reconciled },
        { label: "Requests", ok: reconciliation.requests_reconciled },
        { label: "Errors", ok: reconciliation.errors_reconciled },
        { label: "Cost", ok: reconciliation.cost_reconciled },
      ]
    : [];
  const allOk = checks.length > 0 && checks.every((c) => c.ok);

  return (
    <section id="overview" className="dashboard-section">
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Section A · Executive Overview</span>
          <h2>Platform Headline Metrics</h2>
          <p className="section-description">
            Aggregated usage, reliability, cost, latency, and record coverage computed
            directly from the active filtered source records.
          </p>
        </div>
      </div>

      <div className="kpi-grid">
        {cards.map((card) => (
          <article
            key={card.label}
            className={`kpi-card ${card.warning ? "kpi-card--warning" : ""}`}
          >
            <span className="kpi-label">{card.label}</span>
            <div
              className={`kpi-value tabular ${card.accent ? "kpi-value--accent" : ""}`}
            >
              {card.value}
            </div>
            <div className="kpi-meta tabular">{card.meta}</div>
            <div className="kpi-note">{card.note}</div>
          </article>
        ))}
      </div>

      {reconciliation && (
        <div
          className={`reconciliation-bar ${
            allOk ? "reconciliation-bar--ok" : "reconciliation-bar--warn"
          }`}
        >
          <div>
            <strong>Aggregation Reconciliation:</strong>{" "}
            Regional and service rollups match overall filtered totals across all
            metrics.
          </div>
          <div className="reconciliation-checks">
            {checks.map((check) => (
              <span
                key={check.label}
                className={`check-item ${check.ok ? "check-ok" : "check-warn"}`}
              >
                {check.ok ? "✓" : "⚠"} {check.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
