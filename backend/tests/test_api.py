import hashlib
import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402

DATASET_PATH = BACKEND_DIR / "data" / "service-usage.json"


@pytest.fixture
def client():
    """FastAPI TestClient backed by the real read-only source dataset."""
    return TestClient(main.app)


@pytest.fixture
def isolated_client(tmp_path, monkeypatch):
    """TestClient wired to a small temporary dataset for exact calculation tests."""
    sample_records = [
        {
            "date": "2026-10-01",
            "service": "auth-api",
            "region": "ap-south-1",
            "requests": 1000,
            "errors": 20,
            "p95_ms": 100,
            "cost_usd": 50.0,
        },
        {
            "date": "2026-10-02",
            "service": "auth-api",
            "region": "ap-south-1",
            "requests": 1000,
            "errors": 30,
            "p95_ms": None,  # missing latency should be excluded from mean
            "cost_usd": 30.0,
        },
        {
            "date": "2026-10-02",
            "service": "Payments-API",  # inconsistent casing
            "region": "eu-west-1",
            "requests": 500,
            "errors": 10,
            "p95_ms": 200,
            "cost_usd": -10.0,  # negative cost should be retained & flagged
        },
        {
            "date": "2026-10-02",
            "service": "payments-api",
            "region": "eu-west-1",
            "requests": 500,
            "errors": 10,
            "p95_ms": 200,
            "cost_usd": 40.0,
        },
        # Exact duplicate of record 0
        {
            "date": "2026-10-01",
            "service": "auth-api",
            "region": "ap-south-1",
            "requests": 1000,
            "errors": 20,
            "p95_ms": 100,
            "cost_usd": 50.0,
        },
    ]
    temp_file = tmp_path / "sample-usage.json"
    temp_file.write_text(json.dumps(sample_records), encoding="utf-8")
    monkeypatch.setattr(main, "DATA_FILE", temp_file)
    return TestClient(main.app)


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_health_endpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_services_endpoint(client):
    response = client.get("/api/services")
    assert response.status_code == 200
    payload = response.json()
    assert payload["total_services"] == len(payload["services"])
    assert payload["total_services"] == 8
    # Service names are normalized (lowercase & deduplicated).
    assert "payments-api" in payload["services"]
    assert "Payments-API" not in payload["services"]
    assert payload["services"] == sorted(payload["services"])


def test_summary_calculations_on_isolated_dataset(isolated_client):
    response = isolated_client.get("/api/summary")
    assert response.status_code == 200
    data = response.json()

    # Exact totals (retaining duplicates & negative cost)
    assert data["total_records"] == 5
    assert data["total_requests"] == 4000
    assert data["total_errors"] == 90
    # Volume-weighted error rate = 90 / 4000 * 100 = 2.25%
    assert data["error_rate_percentage"] == pytest.approx(2.25, abs=0.001)
    # Cost = 50 + 30 - 10 + 40 + 50 = 160.0
    assert data["total_reported_cost_usd"] == pytest.approx(160.0, abs=0.01)
    # Avg daily p95 = (100 + 200 + 200 + 100) / 4 = 150.0 (1 null excluded)
    assert data["average_daily_p95_ms"] == pytest.approx(150.0, abs=0.01)
    assert data["latency_observations"] == 4
    assert data["missing_latency_records"] == 1
    assert data["negative_cost_records"] == 1
    assert data["data_quality"]["duplicate_records"] == 1
    assert data["data_quality"]["inconsistent_service_records"] == 1


def test_service_filtering_is_case_insensitive(isolated_client):
    resp_lower = isolated_client.get("/api/summary", params={"service": "payments-api"})
    resp_mixed = isolated_client.get("/api/summary", params={"service": "Payments-API"})

    assert resp_lower.status_code == 200
    assert resp_mixed.status_code == 200

    data_lower = resp_lower.json()
    data_mixed = resp_mixed.json()
    assert data_lower == data_mixed
    assert data_lower["total_records"] == 2
    assert data_lower["total_requests"] == 1000
    assert data_lower["total_errors"] == 20
    assert data_lower["total_reported_cost_usd"] == pytest.approx(30.0, abs=0.01)


def test_date_filtering(isolated_client):
    response = isolated_client.get(
        "/api/summary",
        params={"start_date": "2026-10-02", "end_date": "2026-10-02"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total_records"] == 3
    assert data["total_requests"] == 2000
    assert data["total_errors"] == 50
    assert data["total_reported_cost_usd"] == pytest.approx(60.0, abs=0.01)


def test_date_filtering_empty_range(isolated_client):
    response = isolated_client.get(
        "/api/summary",
        params={"start_date": "2026-11-01", "end_date": "2026-11-05"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total_records"] == 0
    assert data["total_requests"] == 0
    assert data["average_daily_p95_ms"] is None


@pytest.mark.parametrize(
    "endpoint",
    [
        "/api/usage",
        "/api/summary",
        "/api/services/summary",
        "/api/regions/summary",
        "/api/regions/matrix",
        "/api/usage/trends",
        "/api/regions/trends",
        "/api/services/trends",
        "/api/data-quality",
        "/api/dashboard",
    ],
)
def test_invalid_date_range_returns_400(client, endpoint):
    response = client.get(
        endpoint,
        params={"start_date": "2026-10-20", "end_date": "2026-10-10"},
    )
    assert response.status_code == 400
    assert "Start date cannot be after end date." in response.json()["detail"]


def test_real_dataset_reconciliation_and_immutability(client):
    hash_before = _sha256(DATASET_PATH)

    response = client.get("/api/dashboard")
    assert response.status_code == 200
    snapshot = response.json()

    # Reconciliation flags across regional & service rollups
    rec = snapshot["reconciliation"]
    assert rec["records_reconciled"] is True
    assert rec["requests_reconciled"] is True
    assert rec["errors_reconciled"] is True
    assert rec["cost_reconciled"] is True

    # Matrix unavailable cells must stay null, never zero
    unavailable_cells = [c for c in snapshot["matrix"]["cells"] if not c["available"]]
    assert len(unavailable_cells) > 0
    assert all(c["total_requests"] is None for c in unavailable_cells)
    assert all(c["error_rate_percentage"] is None for c in unavailable_cells)

    # Known data quality flags reported accurately without dropping records
    dq = snapshot["data_quality"]
    assert snapshot["summary"]["total_records"] == 241
    assert dq["negative_cost_records"] == 1
    assert dq["missing_latency_records"] == 2
    assert dq["duplicate_records"] == 1
    assert "payments-api" in dq["inconsistent_services"]

    # Source dataset file must remain byte-for-byte unchanged
    assert _sha256(DATASET_PATH) == hash_before
