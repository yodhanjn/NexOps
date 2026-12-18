import json
import os
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="NexOps API",
    description=(
        "Operational analytics API for monitoring service usage, regional "
        "performance, reliability, operating costs, and data quality."
    ),
    version="2.0.0",
)

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
]
extra_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(set(DEFAULT_CORS_ORIGINS + extra_origins)),
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_FILE = Path(__file__).parent / "data" / "service-usage.json"
MISSING_LABEL = "(missing)"


def load_usage_data() -> list[dict]:
    """Load raw usage records from the source JSON dataset without modifying them."""
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as file:
            data = json.load(file)

        if not isinstance(data, list):
            raise ValueError("Expected the JSON file to contain a list of records.")

        return data

    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail="Usage dataset not found.",
        )

    except (json.JSONDecodeError, ValueError) as error:
        raise HTTPException(
            status_code=500,
            detail=f"Invalid usage dataset: {error}",
        )


def normalize_label(value) -> str:
    """Normalize service/region labels for grouping without dropping missing values."""
    if not isinstance(value, str):
        return MISSING_LABEL
    cleaned = value.strip().lower()
    return cleaned if cleaned else MISSING_LABEL


def parse_record_date(raw_date) -> date | None:
    """Safely parse ISO date strings without raising on invalid data."""
    if not isinstance(raw_date, str):
        return None
    try:
        return date.fromisoformat(raw_date.strip())
    except ValueError:
        return None


def is_number(value) -> bool:
    """Check whether a value is a numeric int/float (excluding booleans)."""
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def validate_date_range(start_date: date | None, end_date: date | None) -> None:
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400,
            detail="Start date cannot be after end date.",
        )


def filter_usage_records(
    records: list[dict],
    start_date: date | None = None,
    end_date: date | None = None,
    service: str | None = None,
    region: str | None = None,
) -> list[dict]:
    """Filter records consistently across all endpoints while preserving anomalies."""
    validate_date_range(start_date, end_date)

    normalized_service = normalize_label(service) if service else None
    normalized_region = normalize_label(region) if region else None

    filtered_records = []

    for record in records:
        record_date = parse_record_date(record.get("date"))
        record_service = normalize_label(record.get("service"))
        record_region = normalize_label(record.get("region"))

        if (start_date or end_date) and record_date is None:
            continue
        if start_date and record_date < start_date:
            continue
        if end_date and record_date > end_date:
            continue

        if normalized_service and record_service != normalized_service:
            continue

        if normalized_region and record_region != normalized_region:
            continue

        filtered_records.append(record)

    return filtered_records


def compute_group_metrics(records: list[dict]) -> dict:
    """Compute standardized operational and quality metrics for a group of records."""
    total_requests = 0
    total_errors = 0
    total_cost = 0.0
    latency_values = []

    negative_cost_records = 0
    missing_cost_records = 0
    missing_latency_records = 0
    invalid_numeric_records = 0

    for record in records:
        requests = record.get("requests")
        errors = record.get("errors")
        cost = record.get("cost_usd")
        latency = record.get("p95_ms")

        if is_number(requests):
            total_requests += requests
        else:
            invalid_numeric_records += 1

        if is_number(errors):
            total_errors += errors
        else:
            invalid_numeric_records += 1

        if is_number(cost):
            total_cost += cost
            if cost < 0:
                negative_cost_records += 1
        else:
            missing_cost_records += 1

        if is_number(latency):
            if latency >= 0:
                latency_values.append(latency)
            else:
                invalid_numeric_records += 1
        else:
            missing_latency_records += 1

    error_rate = (
        (total_errors / total_requests) * 100
        if total_requests > 0
        else None
    )

    average_daily_p95 = (
        sum(latency_values) / len(latency_values)
        if latency_values
        else None
    )

    return {
        "total_records": len(records),
        "total_requests": total_requests,
        "total_errors": total_errors,
        "error_rate_percentage": round(error_rate, 3) if error_rate is not None else 0.0,
        "total_reported_cost_usd": round(total_cost, 2),
        "average_daily_p95_ms": (
            round(average_daily_p95, 2) if average_daily_p95 is not None else None
        ),
        "latency_observations": len(latency_values),
        "missing_latency_records": missing_latency_records,
        "negative_cost_records": negative_cost_records,
        "missing_cost_records": missing_cost_records,
        "invalid_numeric_records": invalid_numeric_records,
    }


def build_data_quality_audit(records: list[dict]) -> dict:
    """Perform a non-destructive data-quality audit over the provided records."""
    negative_cost_items = []
    missing_latency_items = []
    missing_region_items = []
    missing_service_items = []
    invalid_records = []

    record_signatures = Counter(
        json.dumps(record, sort_keys=True) for record in records
    )
    duplicate_groups = []
    duplicate_records = 0

    for signature, count in sorted(record_signatures.items()):
        if count > 1:
            parsed = json.loads(signature)
            extra_copies = count - 1
            duplicate_records += extra_copies
            duplicate_groups.append({
                "occurrences": count,
                "extra_copies": extra_copies,
                "record": parsed,
            })

    service_spellings: dict[str, set[str]] = defaultdict(set)
    key_groups: dict[tuple[str, str, str], list[dict]] = defaultdict(list)
    by_service_issues: Counter = Counter()
    by_region_issues: Counter = Counter()
    affected_record_indices: set[int] = set()

    parsed_dates_all: set[date] = set()
    service_dates: dict[str, set[date]] = defaultdict(set)
    region_dates: dict[str, set[date]] = defaultdict(set)

    for idx, record in enumerate(records):
        raw_date = record.get("date")
        raw_service = record.get("service")
        raw_region = record.get("region")
        requests = record.get("requests")
        errors = record.get("errors")
        cost = record.get("cost_usd")
        latency = record.get("p95_ms")

        parsed_date = parse_record_date(raw_date)
        norm_service = normalize_label(raw_service)
        norm_region = normalize_label(raw_region)

        if parsed_date is not None:
            parsed_dates_all.add(parsed_date)
            service_dates[norm_service].add(parsed_date)
            region_dates[norm_region].add(parsed_date)

        key_groups[(str(raw_date), norm_service, norm_region)].append(record)

        record_flagged = False
        record_issue_reasons = []

        if parsed_date is None:
            record_flagged = True
            record_issue_reasons.append(f"invalid_or_missing_date ({raw_date!r})")

        if norm_service == MISSING_LABEL:
            record_flagged = True
            missing_service_items.append({
                "date": raw_date,
                "region": raw_region,
                "service": raw_service,
            })
            record_issue_reasons.append("missing_service")
        else:
            service_spellings[norm_service].add(raw_service.strip())
            if raw_service != raw_service.strip().lower():
                record_flagged = True
                record_issue_reasons.append(f"non_canonical_service_casing ({raw_service!r})")

        if norm_region == MISSING_LABEL:
            record_flagged = True
            missing_region_items.append({
                "date": raw_date,
                "service": raw_service,
                "region": raw_region,
            })
            record_issue_reasons.append("missing_region")

        if not is_number(requests) or requests < 0:
            record_flagged = True
            record_issue_reasons.append(f"invalid_requests ({requests!r})")

        if not is_number(errors) or errors < 0:
            record_flagged = True
            record_issue_reasons.append(f"invalid_errors ({errors!r})")
        elif is_number(requests) and errors > requests:
            record_flagged = True
            record_issue_reasons.append(f"errors_exceed_requests ({errors} > {requests})")

        if not is_number(cost):
            record_flagged = True
            record_issue_reasons.append(f"missing_or_invalid_cost ({cost!r})")
        elif cost < 0:
            record_flagged = True
            negative_cost_items.append({
                "date": raw_date,
                "service": raw_service,
                "normalized_service": norm_service,
                "region": norm_region,
                "cost_usd": cost,
                "requests": requests,
            })

        if latency is None:
            record_flagged = True
            missing_latency_items.append({
                "date": raw_date,
                "service": raw_service,
                "normalized_service": norm_service,
                "region": norm_region,
            })
        elif not is_number(latency) or latency < 0:
            record_flagged = True
            record_issue_reasons.append(f"invalid_p95_ms ({latency!r})")

        if record_issue_reasons:
            # Exclude pure casing flags from invalid_records list (reported separately).
            non_casing = [
                reason
                for reason in record_issue_reasons
                if not reason.startswith("non_canonical_service_casing")
                and reason != "missing_region"
            ]
            if non_casing:
                invalid_records.append({
                    "date": raw_date,
                    "service": raw_service,
                    "region": norm_region,
                    "issues": non_casing,
                })

        if record_flagged:
            affected_record_indices.add(idx)
            by_service_issues[norm_service] += 1
            by_region_issues[norm_region] += 1

    # Also mark duplicate occurrences as affected records.
    seen_signatures: set[str] = set()
    for idx, record in enumerate(records):
        sig = json.dumps(record, sort_keys=True)
        if sig in seen_signatures:
            if idx not in affected_record_indices:
                affected_record_indices.add(idx)
                by_service_issues[normalize_label(record.get("service"))] += 1
                by_region_issues[normalize_label(record.get("region"))] += 1
        else:
            seen_signatures.add(sig)

    inconsistent_services = {
        service_name: sorted(spellings)
        for service_name, spellings in sorted(service_spellings.items())
        if len(spellings) > 1
    }

    inconsistent_service_records = sum(
        1
        for record in records
        if normalize_label(record.get("service")) in inconsistent_services
        and isinstance(record.get("service"), str)
        and record["service"].strip() != record["service"].strip().lower()
    )

    inconsistent_service_total_group_records = sum(
        1
        for record in records
        if normalize_label(record.get("service")) in inconsistent_services
    )

    # Detect conflicting key collisions (same date + normalized service + region, different metrics).
    conflicting_key_groups = []
    for (rec_date, norm_service, norm_region), group in sorted(key_groups.items()):
        if len(group) <= 1:
            continue
        unique_sigs = {json.dumps(item, sort_keys=True) for item in group}
        if len(unique_sigs) > 1:
            conflicting_key_groups.append({
                "date": rec_date,
                "normalized_service": norm_service,
                "region": norm_region,
                "record_count": len(group),
                "records": group,
            })

    # Detect date coverage gaps within the active filtered date range.
    service_date_gaps = []
    region_date_gaps = []
    if len(parsed_dates_all) > 1:
        min_d = min(parsed_dates_all)
        max_d = max(parsed_dates_all)
        all_expected_dates = {
            min_d + timedelta(days=offset)
            for offset in range((max_d - min_d).days + 1)
        }

        for svc in sorted(service_dates.keys()):
            missing_days = sorted(
                d.isoformat() for d in (all_expected_dates - service_dates[svc])
            )
            if missing_days:
                service_date_gaps.append({
                    "service": svc,
                    "missing_dates": missing_days,
                    "missing_count": len(missing_days),
                })

        for reg in sorted(region_dates.keys()):
            missing_days = sorted(
                d.isoformat() for d in (all_expected_dates - region_dates[reg])
            )
            if missing_days:
                region_date_gaps.append({
                    "region": reg,
                    "missing_dates": missing_days,
                    "missing_count": len(missing_days),
                })

    negative_cost_total = round(
        sum(item["cost_usd"] for item in negative_cost_items), 2
    )

    return {
        "total_affected_records": len(affected_record_indices),
        "negative_cost_records": len(negative_cost_items),
        "negative_cost_total_usd": negative_cost_total,
        "negative_cost_items": negative_cost_items,
        "missing_latency_records": len(missing_latency_items),
        "missing_latency_items": missing_latency_items,
        "duplicate_records": duplicate_records,
        "duplicate_groups": duplicate_groups,
        "inconsistent_service_records": inconsistent_service_records,
        "inconsistent_service_group_records": inconsistent_service_total_group_records,
        "inconsistent_services": inconsistent_services,
        "missing_region_records": len(missing_region_items),
        "missing_region_items": missing_region_items,
        "missing_service_records": len(missing_service_items),
        "missing_service_items": missing_service_items,
        "invalid_records_count": len(invalid_records),
        "invalid_records": invalid_records,
        "conflicting_key_groups": conflicting_key_groups,
        "service_date_gaps": service_date_gaps,
        "region_date_gaps": region_date_gaps,
        "by_service": dict(sorted(by_service_issues.items())),
        "by_region": dict(sorted(by_region_issues.items())),
        "methodology_notes": [
            {
                "category": "Exact Duplicates",
                "impact": (
                    "Duplicate rows are retained in all reported totals. "
                    "Duplicate count reports extra copies beyond the first occurrence."
                ),
            },
            {
                "category": "Negative Costs",
                "impact": (
                    "Negative cost_usd entries (e.g., credits or reversals) remain included "
                    "in reported cost totals and are disclosed separately."
                ),
            },
            {
                "category": "Missing p95 Latency",
                "impact": (
                    "Average daily p95 is the arithmetic mean of non-null daily p95 observations. "
                    "Missing entries are excluded from the denominator and disclosed; this is not a true overall p95 percentile."
                ),
            },
            {
                "category": "Service Name Casing",
                "impact": (
                    "Service names are trimmed and lowercased for analytical grouping, "
                    "while original spellings and conflicting same-day records are preserved in this audit."
                ),
            },
        ],
    }


def build_summary(records: list[dict], audit: dict | None = None) -> dict:
    """Build headline KPI summary with reconciliation metadata."""
    metrics = compute_group_metrics(records)
    quality = audit if audit is not None else build_data_quality_audit(records)

    unique_services = sorted({normalize_label(r.get("service")) for r in records})
    unique_regions = sorted({normalize_label(r.get("region")) for r in records})
    unique_dates = sorted({
        r["date"] for r in records if parse_record_date(r.get("date")) is not None
    })

    return {
        **metrics,
        "unique_services": len(unique_services),
        "unique_regions": len(unique_regions),
        "unique_days": len(unique_dates),
        "date_range": {
            "start": unique_dates[0] if unique_dates else None,
            "end": unique_dates[-1] if unique_dates else None,
        },
        "data_quality": {
            "total_affected_records": quality["total_affected_records"],
            "negative_cost_records": quality["negative_cost_records"],
            "negative_cost_total_usd": quality["negative_cost_total_usd"],
            "missing_latency_records": quality["missing_latency_records"],
            "duplicate_records": quality["duplicate_records"],
            "inconsistent_service_records": quality["inconsistent_service_records"],
            "missing_region_records": quality["missing_region_records"],
        },
    }


def build_grouped_summary(
    records: list[dict],
    group_key: str,
    secondary_key: str,
    totals: dict,
) -> list[dict]:
    """Build sorted regional or service summary tables with share percentages."""
    groups: dict[str, list[dict]] = defaultdict(list)
    secondary_values: dict[str, set[str]] = defaultdict(set)

    for record in records:
        primary = normalize_label(record.get(group_key))
        secondary = normalize_label(record.get(secondary_key))
        groups[primary].append(record)
        secondary_values[primary].add(secondary)

    total_requests = totals["total_requests"]
    total_cost = totals["total_reported_cost_usd"]

    results = []
    for name, group_records in groups.items():
        metrics = compute_group_metrics(group_records)
        share_requests = (
            (metrics["total_requests"] / total_requests) * 100
            if total_requests > 0
            else 0.0
        )
        share_cost = (
            (metrics["total_reported_cost_usd"] / total_cost) * 100
            if total_cost > 0
            else 0.0
        )

        entry = {
            group_key: name,
            f"{secondary_key}s": sorted(secondary_values[name]),
            "share_of_requests_pct": round(share_requests, 2),
            "share_of_cost_pct": round(share_cost, 2),
            **metrics,
        }
        results.append(entry)

    results.sort(key=lambda item: (-item["total_requests"], item[group_key]))
    return results


def build_matrix(records: list[dict]) -> dict:
    """Build a Region × Service matrix marking missing combinations as unavailable."""
    regions = sorted({normalize_label(r.get("region")) for r in records})
    services = sorted({normalize_label(r.get("service")) for r in records})

    grouped: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for record in records:
        reg = normalize_label(record.get("region"))
        svc = normalize_label(record.get("service"))
        grouped[(reg, svc)].append(record)

    cells = []
    for reg in regions:
        for svc in services:
            combo_records = grouped.get((reg, svc))
            if not combo_records:
                cells.append({
                    "region": reg,
                    "service": svc,
                    "available": False,
                    "total_records": 0,
                    "total_requests": None,
                    "total_errors": None,
                    "error_rate_percentage": None,
                    "total_reported_cost_usd": None,
                    "average_daily_p95_ms": None,
                    "latency_observations": 0,
                    "missing_latency_records": 0,
                    "negative_cost_records": 0,
                })
            else:
                metrics = compute_group_metrics(combo_records)
                cells.append({
                    "region": reg,
                    "service": svc,
                    "available": True,
                    **metrics,
                })

    return {
        "regions": regions,
        "services": services,
        "cells": cells,
    }


def build_daily_trends(records: list[dict]) -> list[dict]:
    """Build chronologically ordered daily aggregate metrics."""
    daily_groups: dict[str, list[dict]] = defaultdict(list)
    for record in records:
        parsed_date = parse_record_date(record.get("date"))
        if parsed_date is None:
            continue
        daily_groups[parsed_date.isoformat()].append(record)

    trends = []
    for day in sorted(daily_groups.keys()):
        metrics = compute_group_metrics(daily_groups[day])
        trends.append({
            "date": day,
            "requests": metrics["total_requests"],
            "errors": metrics["total_errors"],
            "cost_usd": metrics["total_reported_cost_usd"],
            "error_rate_percentage": metrics["error_rate_percentage"],
            "average_daily_p95_ms": metrics["average_daily_p95_ms"],
            "latency_observations": metrics["latency_observations"],
            "missing_latency_records": metrics["missing_latency_records"],
            "negative_cost_records": metrics["negative_cost_records"],
            "total_records": metrics["total_records"],
        })
    return trends


def build_dimensional_trends(records: list[dict], dimension: str) -> dict:
    """Build daily request/error/cost time series pivoted by region or service."""
    keys = sorted({normalize_label(r.get(dimension)) for r in records})
    dates = sorted({
        parse_record_date(r.get("date")).isoformat()
        for r in records
        if parse_record_date(r.get("date")) is not None
    })

    buckets: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for record in records:
        parsed_date = parse_record_date(record.get("date"))
        if parsed_date is None:
            continue
        buckets[(parsed_date.isoformat(), normalize_label(record.get(dimension)))].append(
            record
        )

    series = []
    for day in dates:
        row: dict = {"date": day}
        for key in keys:
            group = buckets.get((day, key))
            if not group:
                row[key] = None
            else:
                metrics = compute_group_metrics(group)
                row[key] = metrics["total_requests"]
        series.append(row)

    return {
        "dimension": dimension,
        "keys": keys,
        "trends": series,
    }


def build_reconciliation(
    summary: dict,
    regional_summary: list[dict],
    service_summary: list[dict],
) -> dict:
    """Verify that regional and service totals reconcile cleanly with overall totals."""
    reg_requests = sum(r["total_requests"] for r in regional_summary)
    reg_errors = sum(r["total_errors"] for r in regional_summary)
    reg_cost = round(sum(r["total_reported_cost_usd"] for r in regional_summary), 2)
    reg_records = sum(r["total_records"] for r in regional_summary)

    svc_requests = sum(s["total_requests"] for s in service_summary)
    svc_errors = sum(s["total_errors"] for s in service_summary)
    svc_cost = round(sum(s["total_reported_cost_usd"] for s in service_summary), 2)
    svc_records = sum(s["total_records"] for s in service_summary)

    # Allow ±0.02 rounding drift across summed rounded group costs.
    return {
        "records_reconciled": (
            reg_records == summary["total_records"]
            and svc_records == summary["total_records"]
        ),
        "requests_reconciled": (
            reg_requests == summary["total_requests"]
            and svc_requests == summary["total_requests"]
        ),
        "errors_reconciled": (
            reg_errors == summary["total_errors"]
            and svc_errors == summary["total_errors"]
        ),
        "cost_reconciled": (
            abs(reg_cost - summary["total_reported_cost_usd"]) <= 0.05
            and abs(svc_cost - summary["total_reported_cost_usd"]) <= 0.05
        ),
        "regional_totals": {
            "records": reg_records,
            "requests": reg_requests,
            "errors": reg_errors,
            "cost_usd": reg_cost,
        },
        "service_totals": {
            "records": svc_records,
            "requests": svc_requests,
            "errors": svc_errors,
            "cost_usd": svc_cost,
        },
    }


@app.get("/")
def home():
    return {
        "message": "NexOps API — Service Usage Operations Dashboard",
        "version": "2.0.0",
        "status": "running",
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/api/filters")
def get_filter_options():
    records = load_usage_data()
    services = sorted({normalize_label(r.get("service")) for r in records})
    regions = sorted({normalize_label(r.get("region")) for r in records})
    dates = sorted({
        parse_record_date(r.get("date")).isoformat()
        for r in records
        if parse_record_date(r.get("date")) is not None
    })

    return {
        "services": services,
        "regions": regions,
        "min_date": dates[0] if dates else None,
        "max_date": dates[-1] if dates else None,
        "total_records": len(records),
    }


@app.get("/api/services")
def get_services():
    records = load_usage_data()
    services = sorted({normalize_label(r.get("service")) for r in records})
    return {
        "total_services": len(services),
        "services": services,
    }


@app.get("/api/regions")
def get_regions():
    records = load_usage_data()
    regions = sorted({normalize_label(r.get("region")) for r in records})
    return {
        "total_regions": len(regions),
        "regions": regions,
    }


@app.get("/api/usage")
def get_usage(
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
):
    records = load_usage_data()
    filtered_records = filter_usage_records(
        records,
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )

    return {
        "total_records": len(filtered_records),
        "filters": {
            "service": service,
            "region": region,
            "start_date": str(start_date) if start_date else None,
            "end_date": str(end_date) if end_date else None,
        },
        "data": filtered_records,
    }


@app.get("/api/summary")
def get_summary(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )
    return build_summary(records)


@app.get("/api/services/summary")
def get_service_summary(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )
    totals = compute_group_metrics(records)
    results = build_grouped_summary(records, "service", "region", totals)
    return {
        "total_services": len(results),
        "services": results,
    }


@app.get("/api/regions/summary")
def get_region_summary(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )
    totals = compute_group_metrics(records)
    results = build_grouped_summary(records, "region", "service", totals)
    return {
        "total_regions": len(results),
        "regions": results,
    }


@app.get("/api/regions/matrix")
def get_region_service_matrix(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )
    return build_matrix(records)


@app.get("/api/usage/trends")
def get_usage_trends(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )
    trends = build_daily_trends(records)
    return {
        "total_days": len(trends),
        "trends": trends,
    }


@app.get("/api/regions/trends")
def get_region_trends(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )
    return build_dimensional_trends(records, "region")


@app.get("/api/services/trends")
def get_service_trends(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )
    return build_dimensional_trends(records, "service")


@app.get("/api/data-quality")
def get_data_quality(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )
    return {
        "total_records": len(records),
        "data_quality": build_data_quality_audit(records),
    }


@app.get("/api/dashboard")
def get_dashboard_snapshot(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    service: str | None = Query(default=None),
    region: str | None = Query(default=None),
):
    """Return a single atomic snapshot for flicker-free, consistent dashboard updates."""
    records = filter_usage_records(
        load_usage_data(),
        start_date=start_date,
        end_date=end_date,
        service=service,
        region=region,
    )

    audit = build_data_quality_audit(records)
    summary = build_summary(records, audit=audit)
    regional_summary = build_grouped_summary(records, "region", "service", summary)
    service_summary = build_grouped_summary(records, "service", "region", summary)
    matrix = build_matrix(records)
    trends = build_daily_trends(records)
    region_trends = build_dimensional_trends(records, "region")
    service_trends = build_dimensional_trends(records, "service")
    reconciliation = build_reconciliation(summary, regional_summary, service_summary)

    return {
        "filters": {
            "service": service,
            "region": region,
            "start_date": str(start_date) if start_date else None,
            "end_date": str(end_date) if end_date else None,
        },
        "summary": summary,
        "regions": regional_summary,
        "services": service_summary,
        "matrix": matrix,
        "trends": trends,
        "region_trends": region_trends,
        "service_trends": service_trends,
        "data_quality": audit,
        "reconciliation": reconciliation,
    }
