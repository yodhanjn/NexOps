import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
} from "../utils/formatters";

export default function OperationalInsights({ regions, services, trends, summary }) {
  const topRequestRegion =
    regions.length > 0
      ? [...regions].sort((a, b) => b.total_requests - a.total_requests)[0]
      : null;

  const topErrorRateRegion =
    regions.length > 0
      ? [...regions].sort((a, b) => b.error_rate_percentage - a.error_rate_percentage)[0]
      : null;

  const topCostRegion =
    regions.length > 0
      ? [...regions].sort((a, b) => b.total_reported_cost_usd - a.total_reported_cost_usd)[0]
      : null;

  const topErrorRateService =
    services.length > 0
      ? [...services].sort((a, b) => b.error_rate_percentage - a.error_rate_percentage)[0]
      : null;

  const topTrafficDay =
    trends.length > 0
      ? [...trends].sort((a, b) => b.requests - a.requests)[0]
      : null;

  const topErrorDay =
    trends.length > 0
      ? [...trends].sort((a, b) => b.errors - a.errors)[0]
      : null;

  const insights = [
    {
      tag: "Highest-Traffic Region",
      subject: topRequestRegion ? topRequestRegion.region : "N/A",
      metric: topRequestRegion ? formatNumber(topRequestRegion.total_requests) : "—",
      context: topRequestRegion
        ? `${formatPercent(topRequestRegion.share_of_requests_pct, 1)} of total requests · ${topRequestRegion.services.length} ${
            topRequestRegion.services.length === 1 ? "service" : "services"
          }`
        : "No regional data",
      why: "Capacity planning and uptime investments in this region affect the largest share of user traffic.",
      danger: false,
    },
    {
      tag: "Highest Error-Rate Region",
      subject: topErrorRateRegion ? topErrorRateRegion.region : "N/A",
      metric: topErrorRateRegion
        ? formatPercent(topErrorRateRegion.error_rate_percentage, 3)
        : "—",
      context: topErrorRateRegion
        ? `${formatNumber(topErrorRateRegion.total_errors)} errors across ${formatNumber(
            topErrorRateRegion.total_requests
          )} requests`
        : "No regional data",
      why: "Relative failure rate highlights where reliability investigations yield the highest per-request impact.",
      danger: Boolean(topErrorRateRegion),
    },
    {
      tag: "Highest Error-Rate Service",
      subject: topErrorRateService ? topErrorRateService.service : "N/A",
      metric: topErrorRateService
        ? formatPercent(topErrorRateService.error_rate_percentage, 3)
        : "—",
      context: topErrorRateService
        ? `${formatNumber(topErrorRateService.total_errors)} errors · region: ${topErrorRateService.regions.join(
            ", "
          )}`
        : "No service data",
      why: "Prioritizing root-cause analysis on this service targets the highest observed failure rate in the current selection.",
      danger: Boolean(topErrorRateService),
    },
    {
      tag: "Highest-Traffic Day",
      subject: topTrafficDay ? formatDate(topTrafficDay.date) : "N/A",
      metric: topTrafficDay ? formatNumber(topTrafficDay.requests) : "—",
      context:
        topTrafficDay && summary.unique_days > 0
          ? `${(
              topTrafficDay.requests /
              (summary.total_requests / summary.unique_days)
            ).toFixed(2)}× daily average`
          : "No daily data",
      why: "Peak volume days establish the baseline demand that autoscaling and rate limits must comfortably absorb.",
      danger: false,
    },
    {
      tag: "Highest-Error Day",
      subject: topErrorDay ? formatDate(topErrorDay.date) : "N/A",
      metric: topErrorDay ? formatNumber(topErrorDay.errors) : "—",
      context: topErrorDay
        ? `${formatPercent(topErrorDay.error_rate_percentage, 2)} error rate on that day`
        : "No daily data",
      why: "Reviewing deployments and dependency logs around peak error dates helps pinpoint drivers of elevated failures.",
      danger: Boolean(topErrorDay),
    },
    {
      tag: "Highest-Cost Region",
      subject: topCostRegion ? topCostRegion.region : "N/A",
      metric: topCostRegion
        ? formatCurrency(topCostRegion.total_reported_cost_usd)
        : "—",
      context: topCostRegion
        ? `${formatPercent(topCostRegion.share_of_cost_pct, 1)} of total reported cost`
        : "No cost data",
      why: "Focusing FinOps and rightsizing reviews on the largest spend concentration delivers the greatest cost leverage.",
      danger: false,
    },
  ];

  return (
    <section id="insights" className="dashboard-section">
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Section F · Operational Insights</span>
          <h2>Automated Data-Driven Observations</h2>
          <p className="section-description">
            Summary highlights recalculated automatically from active filters without
            arbitrary alert thresholds or fabricated incident labels.
          </p>
        </div>
      </div>

      <div className="insights-grid">
        {insights.map((item) => (
          <article className="insight-card" key={item.tag}>
            <span className="insight-tag">{item.tag}</span>
            <h3 className="insight-subject">{item.subject}</h3>
            <div
              className={`insight-metric tabular ${
                item.danger ? "insight-metric--danger" : ""
              }`}
            >
              {item.metric}
            </div>
            <div className="insight-context tabular">{item.context}</div>
            <p className="insight-why">{item.why}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
