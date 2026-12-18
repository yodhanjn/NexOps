const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function buildQueryParams({ service, region, startDate, endDate }) {
  const params = new URLSearchParams();
  if (service) params.append("service", service);
  if (region) params.append("region", region);
  if (startDate) params.append("start_date", startDate);
  if (endDate) params.append("end_date", endDate);
  const query = params.toString();
  return query ? `?${query}` : "";
}

async function parseError(response, fallback) {
  try {
    const payload = await response.json();
    if (payload && typeof payload.detail === "string") {
      return payload.detail;
    }
  } catch {
    // Ignore non-JSON error responses.
  }
  return fallback;
}

export async function fetchFilterOptions(signal) {
  const response = await fetch(`${API_URL}/api/filters`, { signal });
  if (!response.ok) {
    throw new Error(await parseError(response, "Unable to load filter options."));
  }
  return response.json();
}

export async function fetchDashboardSnapshot(filters, signal) {
  const query = buildQueryParams(filters);
  const response = await fetch(`${API_URL}/api/dashboard${query}`, { signal });
  if (!response.ok) {
    throw new Error(await parseError(response, "Unable to load dashboard analytics."));
  }
  return response.json();
}
