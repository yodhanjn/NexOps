import { formatDate } from "../utils/formatters";

const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "regional", label: "Regional Analytics" },
  { id: "services", label: "Service Analytics" },
  { id: "trends", label: "Time Series" },
  { id: "quality", label: "Data Quality" },
  { id: "insights", label: "Insights" },
];

export default function Header({ dateRange, reconciliation, affectedRecords, activeSection }) {
  const allReconciled =
    reconciliation &&
    reconciliation.records_reconciled &&
    reconciliation.requests_reconciled &&
    reconciliation.errors_reconciled &&
    reconciliation.cost_reconciled;

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="header-top">
          <div className="header-title-group">
            <h1>NexOps</h1>
            <p className="header-subtitle">
              Service Usage Operations Dashboard — traffic volume, reliability, latency,
              operating costs, and source data integrity
            </p>
          </div>

          <div className="header-meta">
            {dateRange?.start && dateRange?.end && (
              <span className="meta-pill tabular">
                {formatDate(dateRange.start)} – {formatDate(dateRange.end)}
              </span>
            )}

            {reconciliation && (
              <span
                className={`meta-pill ${
                  allReconciled ? "meta-pill--ok" : "meta-pill--warn"
                }`}
              >
                <span className="status-dot" aria-hidden="true" />
                {allReconciled ? "Totals reconciled" : "Check reconciliation"}
              </span>
            )}

            {typeof affectedRecords === "number" && affectedRecords > 0 && (
              <span className="meta-pill meta-pill--warn tabular">
                <span className="status-dot" aria-hidden="true" />
                {affectedRecords} quality {affectedRecords === 1 ? "flag" : "flags"}
              </span>
            )}
          </div>
        </div>

        <nav className="section-nav" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`section-nav-link ${
                activeSection === item.id ? "section-nav-link--active" : ""
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
