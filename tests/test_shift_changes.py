import pytest


@pytest.fixture
def roster(client):
    state = client.post("/api/schedules", json={"name": "Shift week"}).json()
    base = f"/api/schedules/{state['id']}"
    state = client.post(f"{base}/staff", json={"name": "An", "max_hours": 8}).json()
    rows = "Hour,Mon,Tue,Wed,Thu,Fri,Sat,Sun\n" + "\n".join(f"{hour}:00,0,0,0,0,0,0,0" for hour in range(7, 15))
    client.post(f"{base}/demand", files={"file": ("open.csv", rows.encode(), "text/csv")})
    state = client.post(f"{base}/assignments", json={
        "staff_id": state["staff"][0]["id"], "shift_id": state["shifts"][0]["id"], "weekday": 0,
    }).json()
    return base, state


def test_shift_time_change_updates_assignments_hours_and_hourly_coverage(client, roster):
    base, saved = roster
    shift_id = saved["shifts"][0]["id"]
    failed = client.put(f"{base}/shifts/{shift_id}", json={"name": "Long shift", "start_hour": 7, "end_hour": 17})
    assert failed.status_code == 409
    assert "weekly limit" in failed.json()["detail"]
    assert client.get(base).json() == saved
    changed = client.put(f"{base}/shifts/{shift_id}", json={"name": "Short morning", "start_hour": 7, "end_hour": 11, "color": "blue"})
    assert changed.status_code == 200
    state = changed.json()
    assert state["assignments"] == saved["assignments"]
    assert state["summary"]["staff_hours"] == 4
    assert state["summary"]["per_staff"][0]["hours"] == 4
    assert state["summary"]["shortage_hours"] == 52
    assert next(cell for cell in state["summary"]["hourly"] if cell["weekday"] == 0 and cell["hour"] == 10)["assigned"] == 1
    assert next(cell for cell in state["summary"]["hourly"] if cell["weekday"] == 0 and cell["hour"] == 11)["assigned"] == 0


def test_shift_removal_and_roster_clear_preserve_other_owned_inputs(client, roster):
    base, original = roster
    other = client.post("/api/schedules", json={"name": "Other"}).json()
    added = client.post(f"{base}/shifts", json={"name": "Midday", "start_hour": 11, "end_hour": 14}).json()
    assert len(added["shifts"]) == 3
    cleared = client.delete(f"{base}/assignments").json()
    assert cleared["assignments"] == [] and cleared["summary"]["staff_hours"] == 0
    for key in ["staff", "shifts", "demand"]:
        assert cleared[key] == added[key]
    reassigned = client.post(f"{base}/assignments", json={
        "staff_id": original["staff"][0]["id"], "shift_id": original["shifts"][0]["id"], "weekday": 2,
    }).json()
    removed = client.delete(f"{base}/shifts/{original['shifts'][0]['id']}").json()
    assert removed["assignments"] == []
    assert len(removed["shifts"]) == 2
    assert removed["staff"] == reassigned["staff"] and removed["demand"] == reassigned["demand"]
    assert removed["summary"]["shortage_hours"] == 56
    assert client.get(f"/api/schedules/{other['id']}").json() == other
