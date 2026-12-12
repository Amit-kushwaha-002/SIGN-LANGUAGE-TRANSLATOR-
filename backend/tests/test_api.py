"""Backend REST API, database isolation, auth, inference, and WebSocket tests."""

from __future__ import annotations


def _sample_hand_payload():
    return {
        "handedness": "Right",
        "landmarks": [{"x": 0.1 + i * 0.01, "y": 0.2 + i * 0.01, "z": 0.0} for i in range(21)],
    }


def test_health_and_model_status(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"

    status_res = client.get("/api/models/status")
    assert status_res.status_code == 200
    status_body = status_res.json()
    assert "static" in status_body and "dynamic" in status_body
    if not status_body["static"]["available"]:
        assert "requires a trained ISL model" in status_body["static"]["message"]


def test_missing_model_predict_behavior_and_validation(client):
    # Invalid landmark count should be rejected with 422
    bad_res = client.post(
        "/api/predict/static",
        json={"hands": [{"handedness": "Right", "landmarks": [{"x": 0.1, "y": 0.2, "z": 0.0}]}]},
    )
    assert bad_res.status_code == 422

    # Valid landmarks should never fabricate predictions if model is missing
    res = client.post("/api/predict/static", json={"hands": [_sample_hand_payload()]})
    assert res.status_code == 200
    data = res.json()
    assert data["detected_hands"] == 1
    if not data["model_available"]:
        assert data["label"] is None
        assert "requires a trained ISL model" in data["status_message"]


def test_auth_registration_login_and_data_isolation(client):
    # Register user A
    reg_a = client.post(
        "/api/auth/register",
        json={
            "email": "usera@example.com",
            "username": "user_a",
            "full_name": "User A",
            "password": "Password123",
        },
    )
    assert reg_a.status_code == 201
    assert reg_a.json()["authenticated"] is True

    # Create history record as User A
    hist_a = client.post(
        "/api/history",
        json={
            "mode": "sign_to_text",
            "input_text": "H E L L O",
            "recognized_sequence": ["H", "E", "L", "L", "O"],
            "output_text": "HELLO",
            "confidence": 0.91,
        },
    )
    assert hist_a.status_code == 201
    record_id = hist_a.json()["id"]

    # Statistics reflect genuine DB rows
    stats_a = client.get("/api/statistics").json()
    assert stats_a["total_translations"] == 1
    assert stats_a["by_mode"]["sign_to_text"] == 1

    # Logout and register User B
    client.post("/api/auth/logout")
    reg_b = client.post(
        "/api/auth/register",
        json={
            "email": "userb@example.com",
            "username": "user_b",
            "full_name": "User B",
            "password": "Password123",
        },
    )
    assert reg_b.status_code == 201

    # User B must NOT see or delete User A's history
    hist_b = client.get("/api/history").json()
    assert hist_b == []
    del_res = client.delete(f"/api/history/{record_id}")
    assert del_res.status_code == 404


def test_sentence_builder_and_text_to_sign_and_signs_catalog(client):
    s1 = client.post(
        "/api/sentence/build",
        json={"tokens": ["H", "I"], "action": "space"},
    ).json()
    assert s1["constructed_text"] == "HI"

    s2 = client.post(
        "/api/sentence/build",
        json={"tokens": ["H", "I", " ", "Hello"], "action": "punctuate", "punctuation": "!"},
    ).json()
    assert s2["constructed_text"] == "HI Hello!"

    signs = client.get("/api/signs?category=greetings").json()
    assert len(signs) >= 4
    first_id = signs[0]["id"]

    fav_res = client.post(f"/api/signs/{first_id}/favorite").json()
    assert fav_res["is_favorite"] is True

    t2s = client.post(
        "/api/translate/text",
        json={"text": "Hello Thank you", "allow_fingerspelling_fallback": True},
    ).json()
    assert t2s["total_tokens"] == 2
    assert t2s["steps"][0]["word"] == "Hello"
    assert t2s["steps"][1]["word"] == "Thank you"


def test_websocket_recognition_flow(client):
    with client.websocket_connect("/ws/recognition") as ws:
        status_msg = ws.receive_json()
        assert status_msg["type"] == "status"
        ws.send_json({"type": "ping"})
        pong = ws.receive_json()
        assert pong["type"] == "pong"

        ws.send_json({"type": "static", "hands": [_sample_hand_payload()]})
        pred = ws.receive_json()
        assert pred["type"] == "prediction"
        assert pred["detected_hands"] == 1
