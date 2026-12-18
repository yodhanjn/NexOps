export const SERIES_PALETTE = [
  "#2563eb", // blue
  "#0f766e", // teal
  "#d97706", // amber
  "#dc2626", // red
  "#4f46e5", // indigo
  "#059669", // emerald
  "#db2777", // rose
  "#0891b2", // cyan
];

export const REGION_COLORS = {
  "ap-south-1": "#2563eb",
  "ap-southeast-1": "#0f766e",
  "eu-west-1": "#d97706",
  "us-east-1": "#4f46e5",
};

export function getSeriesColor(key, index) {
  return REGION_COLORS[key] || SERIES_PALETTE[index % SERIES_PALETTE.length];
}

export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "N/A";
  }
  return Number(value).toLocaleString("en-US");
}

export function formatCompact(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "N/A";
  }
  const num = Number(value);
  const abs = Math.abs(num);
  if (abs >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2)}M`;
  }
  if (abs >= 1_000) {
    return `${(num / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}K`;
  }
  return String(Math.round(num));
}

export function formatCurrency(value, options = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "N/A";
  }
  const { decimals = 2, compact = false } = options;
  const num = Number(value);
  if (compact && Math.abs(num) >= 1_000) {
    const sign = num < 0 ? "-" : "";
    return `${sign}$${formatCompact(Math.abs(num))}`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatPercent(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "N/A";
  }
  return `${Number(value).toFixed(decimals)}%`;
}

export function formatLatency(value, decimals = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "N/A";
  }
  return `${Number(value).toFixed(decimals)} ms`;
}

export function formatDate(dateStr) {
  if (!dateStr) return "N/A";
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function formatShortDate(dateStr) {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function sortRows(rows, key, direction = "desc") {
  const factor = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const valA = a[key];
    const valB = b[key];

    if (valA === null || valA === undefined) return 1;
    if (valB === null || valB === undefined) return -1;

    if (typeof valA === "string" || typeof valB === "string") {
      return String(valA).localeCompare(String(valB)) * factor;
    }

    return (Number(valA) - Number(valB)) * factor;
  });
}
