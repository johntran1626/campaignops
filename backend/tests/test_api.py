from fastapi.testclient import TestClient

from backend.app.main import app, services

client = TestClient(app)


def test_health_reports_sources() -> None:
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert body["catalog_source"] in ("fixture", "postgres")


def test_generate_without_key_is_503() -> None:
    assert services.client is None
    res = client.post("/api/campaigns/generate", json={"brief": "push panda dunks to everyone"})
    assert res.status_code == 503


def test_validation_and_not_found() -> None:
    assert client.post("/api/campaigns/generate", json={"brief": "short"}).status_code == 422
    missing = "00000000-0000-0000-0000-000000000000"
    assert client.get(f"/api/campaigns/{missing}").status_code == 404
    assert client.get("/api/campaigns").status_code == 200
    assert client.get("/api/evals/runs").status_code == 200


def test_generate_is_rate_limited_per_visitor() -> None:
    limiter = services.limiter
    saved = limiter.per_visitor_per_day
    limiter.per_visitor_per_day = 0
    try:
        res = client.post("/api/campaigns/generate", json={"brief": "push panda dunks to everyone"})
    finally:
        limiter.per_visitor_per_day = saved
    assert res.status_code == 429
    assert "Demo limit reached" in res.json()["detail"]
    assert res.headers["Retry-After"]


def test_unavailable_agent_does_not_use_up_a_try() -> None:
    limiter = services.limiter
    saved = limiter.per_visitor_per_day
    limiter.per_visitor_per_day = 1
    try:
        for _ in range(3):
            res = client.post(
                "/api/campaigns/generate", json={"brief": "push panda dunks to everyone"}
            )
            assert res.status_code == 503
    finally:
        limiter.per_visitor_per_day = saved
