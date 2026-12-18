import { useCallback, useEffect, useRef, useState } from "react";
import Header from "./components/Header";
import FilterBar from "./components/FilterBar";
import ExecutiveOverview from "./components/ExecutiveOverview";
import RegionalAnalytics from "./components/RegionalAnalytics";
import ServiceAnalytics from "./components/ServiceAnalytics";
import TimeSeriesAnalytics from "./components/TimeSeriesAnalytics";
import DataQualitySection from "./components/DataQualitySection";
import OperationalInsights from "./components/OperationalInsights";
import { fetchDashboardSnapshot, fetchFilterOptions } from "./services/api";
import "./App.css";

const EMPTY_FILTERS = {
  service: "",
  region: "",
  startDate: "",
  endDate: "",
};

const SECTION_IDS = [
  "overview",
  "regional",
  "services",
  "trends",
  "quality",
  "insights",
];

function App() {
  const [filterOptions, setFilterOptions] = useState({
    services: [],
    regions: [],
    min_date: null,
    max_date: null,
    total_records: null,
  });

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [snapshot, setSnapshot] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState("overview");

  const validationError =
    filters.startDate &&
    filters.endDate &&
    filters.startDate > filters.endDate
      ? "Invalid date range: Start date cannot be after end date."
      : "";

  const abortControllerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const hasLoadedRef = useRef(false);

  // Load dynamic filter options (services, regions, date bounds) once on mount.
  useEffect(() => {
    const controller = new AbortController();

    async function loadOptions() {
      try {
        const data = await fetchFilterOptions(controller.signal);
        setFilterOptions(data);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      }
    }

    loadOptions();
    return () => controller.abort();
  }, []);

  // Track visible section in header nav during native scroll.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: "-140px 0px -55% 0px", threshold: 0.05 }
    );

    SECTION_IDS.forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, [snapshot]);

  const loadDashboard = useCallback(async (nextFilters) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (hasLoadedRef.current) {
      setIsUpdating(true);
    } else {
      setInitialLoading(true);
    }
    setError("");

    try {
      const data = await fetchDashboardSnapshot(nextFilters, controller.signal);
      setSnapshot(data);
      hasLoadedRef.current = true;
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message);
    } finally {
      if (abortControllerRef.current === controller) {
        setInitialLoading(false);
        setIsUpdating(false);
      }
    }
  }, []);

  // Automatically fetch dashboard analytics when filters change (debounced + abort-safe).
  useEffect(() => {
    if (validationError) {
      return undefined;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const delay = hasLoadedRef.current ? 180 : 0;
    debounceTimerRef.current = setTimeout(() => {
      loadDashboard(filters);
    }, delay);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [filters, validationError, loadDashboard]);

  // Abort any in-flight request on unmount.
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  function handleFilterChange(field, value) {
    setFilters((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  function handleResetFilters() {
    setFilters(EMPTY_FILTERS);
  }

  const hasRecords = Boolean(snapshot && snapshot.summary.total_records > 0);

  return (
    <div className="app-shell">
      <Header
        dateRange={snapshot?.summary?.date_range}
        reconciliation={snapshot?.reconciliation}
        affectedRecords={snapshot?.data_quality?.total_affected_records}
        activeSection={activeSection}
      />

      <FilterBar
        filters={filters}
        options={filterOptions}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
        isUpdating={isUpdating}
        validationError={validationError}
        totalRecords={filterOptions.total_records}
        filteredRecords={snapshot?.summary?.total_records}
      />

      <main className="dashboard-container">
        {error && (
          <div className="error-banner" role="alert">
            <span>
              <strong>Unable to load analytics:</strong> {error}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => loadDashboard(filters)}
            >
              Retry
            </button>
          </div>
        )}

        {initialLoading && !snapshot ? (
          <div aria-busy="true" aria-label="Loading dashboard data">
            <div className="skeleton-grid">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div className="skeleton-box" key={idx} />
              ))}
            </div>
            <div className="skeleton-chart" />
          </div>
        ) : snapshot && !hasRecords ? (
          <div className="state-panel">
            <h3>No records match the current filters</h3>
            <p>
              Try broadening your date range or clearing the selected region/service
              combination. Missing region-service pairs represent unprovisioned
              deployments, not zero-traffic errors.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleResetFilters}
            >
              Reset all filters
            </button>
          </div>
        ) : snapshot ? (
          <div
            className={`dashboard-content ${
              isUpdating ? "dashboard-content--updating" : ""
            }`}
          >
            <ExecutiveOverview
              summary={snapshot.summary}
              reconciliation={snapshot.reconciliation}
            />

            <RegionalAnalytics
              regions={snapshot.regions}
              matrix={snapshot.matrix}
              summary={snapshot.summary}
            />

            <ServiceAnalytics
              services={snapshot.services}
              summary={snapshot.summary}
            />

            <TimeSeriesAnalytics
              trends={snapshot.trends}
              regionTrends={snapshot.region_trends}
              serviceTrends={snapshot.service_trends}
              dataQuality={snapshot.data_quality}
            />

            <DataQualitySection
              dataQuality={snapshot.data_quality}
              totalRecords={snapshot.summary.total_records}
            />

            <OperationalInsights
              regions={snapshot.regions}
              services={snapshot.services}
              trends={snapshot.trends}
              summary={snapshot.summary}
            />
          </div>
        ) : null}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            NexOps · Service Usage Operations Dashboard · Source records preserved unaltered
          </span>
          <span className="tabular">
            {filterOptions.total_records !== null
              ? `${filterOptions.total_records} total dataset records · `
              : ""}
            All rates volume-weighted · Average daily p95 excludes nulls
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
