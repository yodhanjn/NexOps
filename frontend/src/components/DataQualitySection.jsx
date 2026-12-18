import { formatCurrency, formatDate, formatNumber } from "../utils/formatters";

export default function DataQualitySection({ dataQuality, totalRecords }) {
  if (!dataQuality) return null;

  const statCards = [
    {
      label: "Affected Records",
      value: dataQuality.total_affected_records,
      sub:
        totalRecords > 0
          ? `${((dataQuality.total_affected_records / totalRecords) * 100).toFixed(1)}% of ${formatNumber(
              totalRecords
            )} records`
          : "No records in filter",
    },
    {
      label: "Negative Costs",
      value: dataQuality.negative_cost_records,
      sub:
        dataQuality.negative_cost_records > 0
          ? `Impact: ${formatCurrency(dataQuality.negative_cost_total_usd)}`
          : "None detected",
    },
    {
      label: "Missing Latency",
      value: dataQuality.missing_latency_records,
      sub: "Null p95_ms observations",
    },
    {
      label: "Exact Duplicates",
      value: dataQuality.duplicate_records,
      sub: "Extra copies beyond first",
    },
    {
      label: "Casing Variants",
      value: dataQuality.inconsistent_service_records,
      sub: "Non-canonical service names",
    },
    {
      label: "Missing / Invalid",
      value:
        dataQuality.missing_region_records +
        dataQuality.missing_service_records +
        dataQuality.invalid_records_count,
      sub: `Regions: ${dataQuality.missing_region_records} · Fields: ${dataQuality.invalid_records_count}`,
    },
  ];

  const inconsistentEntries = Object.entries(dataQuality.inconsistent_services || {});
  const serviceEntries = Object.entries(dataQuality.by_service || {});
  const regionEntries = Object.entries(dataQuality.by_region || {});

  return (
    <section id="quality" className="dashboard-section">
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Section E · Data Quality & Reliability</span>
          <h2>Non-Destructive Source Data Audit</h2>
          <p className="section-description">
            Every source record is audited dynamically without modifying or dropping data.
            Issues below remain visible so stakeholders can interpret reported totals with
            full transparency.
          </p>
        </div>
      </div>

      <div className="quality-kpi-grid">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`quality-stat-card ${
              card.value > 0 ? "quality-stat-card--flagged" : "quality-stat-card--clean"
            }`}
          >
            <span className="quality-stat-label">{card.label}</span>
            <span className="quality-stat-value tabular">{formatNumber(card.value)}</span>
            <span className="quality-stat-sub tabular">{card.sub}</span>
          </div>
        ))}
      </div>

      <div className="audit-grid">
        {/* Negative Costs */}
        <article className="audit-card">
          <div className="audit-card-header">
            <h3 className="audit-card-title">Negative Cost Records</h3>
            <span
              className={`audit-badge ${
                dataQuality.negative_cost_records > 0
                  ? "audit-badge--warn"
                  : "audit-badge--ok"
              }`}
            >
              {dataQuality.negative_cost_records}{" "}
              {dataQuality.negative_cost_records === 1 ? "record" : "records"}
            </span>
          </div>
          {dataQuality.negative_cost_items?.length > 0 ? (
            <ul className="audit-list">
              {dataQuality.negative_cost_items.map((item, idx) => (
                <li className="audit-list-item tabular" key={`${item.date}-${item.service}-${idx}`}>
                  <strong>{formatDate(item.date)}</strong> · <code>{item.service}</code> (
                  <code>{item.region}</code>) reported{" "}
                  <strong>{formatCurrency(item.cost_usd)}</strong> across{" "}
                  {formatNumber(item.requests)} requests.
                </li>
              ))}
            </ul>
          ) : (
            <p className="audit-list-item" style={{ margin: 0 }}>
              No negative cost records in the active filtered dataset.
            </p>
          )}
          <div className="audit-impact">
            <strong>Calculation impact:</strong> Retained in total reported cost (not
            clamped or dropped). Likely represents a billing credit, adjustment, or sign
            error that warrants finance verification.
          </div>
        </article>

        {/* Missing Latency */}
        <article className="audit-card">
          <div className="audit-card-header">
            <h3 className="audit-card-title">Missing p95 Latency Values</h3>
            <span
              className={`audit-badge ${
                dataQuality.missing_latency_records > 0
                  ? "audit-badge--warn"
                  : "audit-badge--ok"
              }`}
            >
              {dataQuality.missing_latency_records}{" "}
              {dataQuality.missing_latency_records === 1 ? "record" : "records"}
            </span>
          </div>
          {dataQuality.missing_latency_items?.length > 0 ? (
            <ul className="audit-list">
              {dataQuality.missing_latency_items.map((item, idx) => (
                <li className="audit-list-item" key={`${item.date}-${item.service}-${idx}`}>
                  <strong>{formatDate(item.date)}</strong> · <code>{item.service}</code> (
                  <code>{item.region}</code>) has <code>p95_ms: null</code>.
                </li>
              ))}
            </ul>
          ) : (
            <p className="audit-list-item" style={{ margin: 0 }}>
              All filtered records include numeric p95 latency observations.
            </p>
          )}
          <div className="audit-impact">
            <strong>Calculation impact:</strong> Excluded from the average daily p95
            denominator (never imputed as zero). Other metrics (requests, errors, cost)
            from these records remain included.
          </div>
        </article>

        {/* Duplicates & Key Collisions */}
        <article className="audit-card">
          <div className="audit-card-header">
            <h3 className="audit-card-title">Exact Duplicates & Key Collisions</h3>
            <span
              className={`audit-badge ${
                dataQuality.duplicate_records > 0 ||
                dataQuality.conflicting_key_groups?.length > 0
                  ? "audit-badge--warn"
                  : "audit-badge--ok"
              }`}
            >
              {dataQuality.duplicate_records} dup ·{" "}
              {dataQuality.conflicting_key_groups?.length || 0} conflict
            </span>
          </div>
          {dataQuality.duplicate_groups?.length > 0 ||
          dataQuality.conflicting_key_groups?.length > 0 ? (
            <ul className="audit-list">
              {dataQuality.duplicate_groups.map((grp, idx) => (
                <li className="audit-list-item tabular" key={`dup-${idx}`}>
                  <strong>Exact duplicate (×{grp.occurrences})</strong>:{" "}
                  {formatDate(grp.record.date)} · <code>{grp.record.service}</code> (
                  <code>{grp.record.region}</code>) —{" "}
                  {formatNumber(grp.record.requests)} requests,{" "}
                  {formatNumber(grp.record.errors)} errors,{" "}
                  {formatCurrency(grp.record.cost_usd)}, {grp.record.p95_ms} ms.
                </li>
              ))}
              {dataQuality.conflicting_key_groups?.map((grp, idx) => (
                <li className="audit-list-item tabular" key={`conflict-${idx}`}>
                  <strong>Conflicting same-day key</strong>: {formatDate(grp.date)} ·{" "}
                  <code>{grp.normalized_service}</code> (<code>{grp.region}</code>) has{" "}
                  {grp.record_count} distinct records:{" "}
                  {grp.records
                    .map(
                      (r) =>
                        `${r.service} (${formatNumber(r.requests)} req, ${r.p95_ms ?? "null"} ms, ${formatCurrency(r.cost_usd)})`
                    )
                    .join(" vs. ")}
                  .
                </li>
              ))}
            </ul>
          ) : (
            <p className="audit-list-item" style={{ margin: 0 }}>
              No exact duplicate records or same-day key collisions in the filtered view.
            </p>
          )}
          <div className="audit-impact">
            <strong>Calculation impact:</strong> All duplicate copies remain included in
            reported totals. Conflicting same-day entries can indicate upstream
            mislabelling — do not deduplicate automatically without confirming source logs.
          </div>
        </article>

        {/* Service Casing & Date Coverage Gaps */}
        <article className="audit-card">
          <div className="audit-card-header">
            <h3 className="audit-card-title">
              Service Naming & Date Coverage Gaps
            </h3>
            <span
              className={`audit-badge ${
                inconsistentEntries.length > 0 ||
                dataQuality.service_date_gaps?.length > 0
                  ? "audit-badge--warn"
                  : "audit-badge--ok"
              }`}
            >
              {inconsistentEntries.length} casing ·{" "}
              {dataQuality.service_date_gaps?.length || 0} gap
            </span>
          </div>
          {inconsistentEntries.length > 0 ||
          dataQuality.service_date_gaps?.length > 0 ? (
            <ul className="audit-list">
              {inconsistentEntries.map(([normalized, spellings]) => (
                <li className="audit-list-item" key={normalized}>
                  <strong>Inconsistent spelling</strong> for <code>{normalized}</code>:{" "}
                  {spellings.map((sp, i) => (
                    <span key={sp}>
                      <code>{sp}</code>
                      {i < spellings.length - 1 ? ", " : ""}
                    </span>
                  ))}{" "}
                  ({dataQuality.inconsistent_service_records} non-canonical{" "}
                  {dataQuality.inconsistent_service_records === 1 ? "row" : "rows"}).
                </li>
              ))}
              {dataQuality.service_date_gaps?.map((gap) => (
                <li className="audit-list-item" key={gap.service}>
                  <strong>Missing date coverage</strong> for <code>{gap.service}</code>:{" "}
                  {gap.missing_count}{" "}
                  {gap.missing_count === 1 ? "day" : "days"} missing in range (
                  {gap.missing_dates.map(formatDate).join(", ")}).
                </li>
              ))}
            </ul>
          ) : (
            <p className="audit-list-item" style={{ margin: 0 }}>
              No inconsistent service spellings or date coverage gaps detected.
            </p>
          )}
          <div className="audit-impact">
            <strong>Affected breakdown:</strong>{" "}
            {serviceEntries.length > 0
              ? `Services: ${serviceEntries.map(([k, v]) => `${k} (${v})`).join(", ")}. `
              : "No service issues. "}
            {regionEntries.length > 0
              ? `Regions: ${regionEntries.map(([k, v]) => `${k} (${v})`).join(", ")}.`
              : "No region issues."}
          </div>
        </article>
      </div>

      {/* Methodology Notes */}
      {dataQuality.methodology_notes?.length > 0 && (
        <div className="methodology-grid">
          {dataQuality.methodology_notes.map((note) => (
            <div className="methodology-card" key={note.category}>
              <h4>{note.category}</h4>
              <p>{note.impact}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
