import os
import secrets

import pytest
from fastapi.testclient import TestClient

os.environ["ELARAMED_API_KEY"] = secrets.token_urlsafe(32)

import main
from main import VALID_BODY_ZONES, app, le


client = TestClient(app, raise_server_exceptions=False)
VALID_PAYLOAD = {
    "symptoms": ["joint pain", "stiffness"],
    "body_zone": VALID_BODY_ZONES[0],
    "age": 45,
    "pain": 7,
    "severity": 2,
}


def test_health_is_public():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_predict_without_api_key_returns_401():
    response = client.post("/predict-symptoms", json=VALID_PAYLOAD)

    assert response.status_code == 401


def test_predict_with_wrong_api_key_returns_401():
    response = client.post(
        "/predict-symptoms",
        json=VALID_PAYLOAD,
        headers={"X-API-Key": "invalid-test-key"},
    )

    assert response.status_code == 401


def test_predict_with_valid_api_key_returns_known_specialty():
    response = client.post(
        "/predict-symptoms",
        json=VALID_PAYLOAD,
        headers={"X-API-Key": os.environ["ELARAMED_API_KEY"]},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["specialty"] in set(le.classes_)
    assert result["top3"]


@pytest.mark.parametrize(
    "payload",
    [
        {**VALID_PAYLOAD, "body_zone": "not-a-zone"},
        {**VALID_PAYLOAD, "symptoms": []},
    ],
)
def test_invalid_prediction_payload_returns_422(payload):
    response = client.post(
        "/predict-symptoms",
        json=payload,
        headers={"X-API-Key": os.environ["ELARAMED_API_KEY"]},
    )

    assert response.status_code == 422


def test_predict_mri_is_not_implemented():
    response = client.post(
        "/predict-mri",
        headers={"X-API-Key": os.environ["ELARAMED_API_KEY"]},
    )

    assert response.status_code == 501
    assert response.json()["detail"] == "Module en développement."


def test_unexpected_error_returns_generic_500(monkeypatch):
    def fail_prediction(_):
        raise RuntimeError("internal test failure")

    monkeypatch.setattr(main.best_model, "predict", fail_prediction)
    response = client.post(
        "/predict-symptoms",
        json=VALID_PAYLOAD,
        headers={"X-API-Key": os.environ["ELARAMED_API_KEY"]},
    )

    assert response.status_code == 500
    assert response.json() == {"detail": "Internal server error"}
    assert "Traceback" not in response.text
