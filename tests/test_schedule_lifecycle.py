from fastapi.testclient import TestClient

from backend.app import create_app


def test_zero_hour_staff_cannot_be_assigned_and_can_be_renamed(client):
    schedule = client.post("/api/schedules", json={"name": "Week A"}).json()
    base = f"/api/schedules/{schedule['id']}"
    schedule = client.post(f"{base}/staff", json={"name": "An", "max_hours": 0}).json()
    person = schedule["staff"][0]
    assert schedule["summary"]["per_staff"][0]["utilization"] == 0
    rejected = client.post(f"{base}/assignments", json={
        "staff_id": person["id"], "shift_id": schedule["shifts"][0]["id"], "weekday": 0,
    })
    assert rejected.status_code == 409
    assert client.get(base).json()["assignments"] == []
    updated = client.put(f"{base}/staff/{person['id']}", json={"name": "An Nguyen", "max_hours": 16})
    assert updated.status_code == 200
    assert updated.json()["staff"][0]["name"] == "An Nguyen"
    assert updated.json()["staff"][0]["max_hours"] == 16


def test_schedules_keep_all_owned_data_isolated_and_rename_without_loss(client):
    first = client.post("/api/schedules", json={"name": "Week A"}).json()
    base = f"/api/schedules/{first['id']}"
    first = client.post(f"{base}/staff", json={"name": "An", "max_hours": 40}).json()
    client.post(f"{base}/demand/sample")
    first = client.post(f"{base}/assignments", json={
        "staff_id": first["staff"][0]["id"], "shift_id": first["shifts"][0]["id"], "weekday": 0,
    }).json()
    second = client.post("/api/schedules", json={"name": "Week B"}).json()
    assert second["staff"] == second["demand"] == second["assignments"] == []
    assert [(shift["start_hour"], shift["end_hour"]) for shift in second["shifts"]] == [(7, 15), (15, 23)]
    assert {shift["id"] for shift in first["shifts"]}.isdisjoint(shift["id"] for shift in second["shifts"])
    renamed = client.put(base, json={"name": "Renamed A", "transactions_per_staff_hour": 20}).json()
    assert renamed["name"] == "Renamed A"
    for field in ["staff", "shifts", "demand", "assignments"]:
        assert renamed[field] == first[field]
    client.delete(base)
    assert client.get(f"/api/schedules/{second['id']}").json() == second


def test_edited_schedule_and_staff_survive_restart(tmp_path):
    path = str(tmp_path / "restart.sqlite")
    with TestClient(create_app(path, seed=False)) as client:
        state = client.post("/api/schedules", json={"name": "Original"}).json()
        base = f"/api/schedules/{state['id']}"
        state = client.post(f"{base}/staff", json={"name": "An", "max_hours": 40}).json()
        person = state["staff"][0]["id"]
        client.put(base, json={"name": "Edited week", "transactions_per_staff_hour": 25})
        client.put(f"{base}/staff/{person}", json={"name": "An Nguyen", "max_hours": 24})
        saved = client.post(f"{base}/assignments", json={
            "staff_id": person, "shift_id": state["shifts"][0]["id"], "weekday": 2,
        }).json()
    with TestClient(create_app(path, seed=False)) as client:
        assert client.get(base).json() == saved
