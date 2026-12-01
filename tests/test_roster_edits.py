import pytest


@pytest.fixture
def roster(client):
    state = client.post("/api/schedules", json={"name": "Cover week"}).json()
    base = f"/api/schedules/{state['id']}"
    for name in ["An", "Binh", "Chi"]:
        state = client.post(f"{base}/staff", json={"name": name, "max_hours": 8}).json()
    return base, state


def test_failed_reassignment_preserves_original_assignment_and_all_totals(client, roster):
    base, state = roster
    for index, day in [(0, 0), (1, 1)]:
        state = client.post(f"{base}/assignments", json={
            "staff_id": state["staff"][index]["id"], "shift_id": state["shifts"][0]["id"], "weekday": day,
        }).json()
    original = state["assignments"][0]
    rejected = client.put(f"{base}/assignments/{original['id']}", json={
        "staff_id": state["staff"][1]["id"], "shift_id": original["shift_id"], "weekday": 0,
    })
    assert rejected.status_code == 409
    assert "weekly limit" in rejected.json()["detail"]
    assert client.get(base).json() == state
    other = client.post("/api/schedules", json={"name": "Unrelated week"}).json()
    rejected = client.put(f"{base}/assignments/{original['id']}", json={
        "staff_id": original["staff_id"], "shift_id": other["shifts"][0]["id"], "weekday": 0,
    })
    assert rejected.status_code == 409
    assert client.get(base).json() == state


def test_busy_saturday_cover_replacement_and_removal_report_each_change(client, roster):
    base, state = roster
    report = b"Hour,Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,0,0,0,0,0,45,0"
    client.post(f"{base}/demand", files={"file": ("saturday.csv", report, "text/csv")})
    for index in [0, 1]:
        state = client.post(f"{base}/assignments", json={
            "staff_id": state["staff"][index]["id"], "shift_id": state["shifts"][0]["id"], "weekday": 5,
        }).json()
    assert state["summary"]["daily"][5]["shortage_hours"] == 1
    assignment = state["assignments"][0]
    replaced = client.put(f"{base}/assignments/{assignment['id']}", json={
        "staff_id": state["staff"][2]["id"], "shift_id": assignment["shift_id"], "weekday": 5,
    }).json()
    assert replaced["summary"]["staff_hours"] == 16
    assert replaced["summary"]["shortage_hours"] == 7
    assert replaced["summary"]["daily"][5]["shortage_hours"] == 1
    assert [item["hours"] for item in replaced["summary"]["per_staff"]] == [0, 8, 8]
    removed = client.delete(f"{base}/assignments/{assignment['id']}").json()
    assert removed["summary"]["daily"][5]["shortage_hours"] == 2
    assert removed["summary"]["staff_hours"] == 8
