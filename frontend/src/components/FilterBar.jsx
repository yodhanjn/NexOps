import { formatDate } from "../utils/formatters";

export default function FilterBar({
  filters,
  options,
  onChange,
  onReset,
  isUpdating,
  validationError,
  totalRecords,
  filteredRecords,
}) {
  const hasActiveFilters = Boolean(
    filters.service || filters.region || filters.startDate || filters.endDate
  );

  return (
    <div className="filter-bar-wrapper" role="region" aria-label="Dashboard filters">
      <div className="filter-bar-inner">
        <div className="filter-row">
          <div className="filter-field">
            <label htmlFor="filter-start-date">Start Date</label>
            <input
              id="filter-start-date"
              type="date"
              className="filter-input tabular"
              value={filters.startDate}
              min={options.min_date || undefined}
              max={options.max_date || undefined}
              onChange={(e) => onChange("startDate", e.target.value)}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="filter-end-date">End Date</label>
            <input
              id="filter-end-date"
              type="date"
              className="filter-input tabular"
              value={filters.endDate}
              min={options.min_date || undefined}
              max={options.max_date || undefined}
              onChange={(e) => onChange("endDate", e.target.value)}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="filter-region">Region</label>
            <select
              id="filter-region"
              className="filter-input"
              value={filters.region}
              onChange={(e) => onChange("region", e.target.value)}
            >
              <option value="">All Regions ({options.regions.length})</option>
              {options.regions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="filter-service">Service</label>
            <select
              id="filter-service"
              className="filter-input"
              value={filters.service}
              onChange={(e) => onChange("service", e.target.value)}
            >
              <option value="">All Services ({options.services.length})</option>
              {options.services.map((svc) => (
                <option key={svc} value={svc}>
                  {svc}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-actions">
            {isUpdating && (
              <span className="updating-badge" role="status" aria-live="polite">
                <span className="spinner" aria-hidden="true" />
                Updating...
              </span>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onReset}
              disabled={!hasActiveFilters}
            >
              Reset filters
            </button>
          </div>
        </div>

        <div className="filter-footer">
          <div className="active-chips">
            {filters.startDate && (
              <span className="filter-chip">
                From {formatDate(filters.startDate)}
                <button
                  type="button"
                  aria-label="Clear start date filter"
                  onClick={() => onChange("startDate", "")}
                >
                  ×
                </button>
              </span>
            )}
            {filters.endDate && (
              <span className="filter-chip">
                To {formatDate(filters.endDate)}
                <button
                  type="button"
                  aria-label="Clear end date filter"
                  onClick={() => onChange("endDate", "")}
                >
                  ×
                </button>
              </span>
            )}
            {filters.region && (
              <span className="filter-chip">
                Region: {filters.region}
                <button
                  type="button"
                  aria-label="Clear region filter"
                  onClick={() => onChange("region", "")}
                >
                  ×
                </button>
              </span>
            )}
            {filters.service && (
              <span className="filter-chip">
                Service: {filters.service}
                <button
                  type="button"
                  aria-label="Clear service filter"
                  onClick={() => onChange("service", "")}
                >
                  ×
                </button>
              </span>
            )}
            {!hasActiveFilters && (
              <span className="filter-hint">
                Filters apply automatically across all charts, tables, and audit checks.
              </span>
            )}
          </div>

          {typeof filteredRecords === "number" && (
            <span className="filter-hint tabular">
              Showing {filteredRecords.toLocaleString("en-US")} of{" "}
              {(totalRecords ?? filteredRecords).toLocaleString("en-US")} source records
            </span>
          )}
        </div>

        {validationError && (
          <div className="filter-error" role="alert">
            {validationError}
          </div>
        )}
      </div>
    </div>
  );
}
