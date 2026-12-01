from pathlib import Path

import pytest


HEADER = "Hour,Mon,Tue,Wed,Thu,Fri,Sat,Sun\n"
SAMPLE = Path(__file__).resolve().parent.parent / "sample_transaction_interview.csv"


@pytest.fixture
def roster(client):
    schedule = client.post("/api/schedules", json={"name": "Demand week"}).json()
    base = f"/api/schedules/{schedule['id']}"
    schedule = client.post(f"{base}/staff", json={"name": "An", "max_hours": 40}).json()
    schedule = client.post(f"{base}/assignments", json={
        "staff_id": schedule["staff"][0]["id"], "shift_id": schedule["shifts"][0]["id"], "weekday": 0,
    }).json()
    return base, schedule


def test_variant_report_and_target_change_preserve_assignments(client, roster):
    base, original = roster
    report = '\ufeff"Another week label"\nHour,Sun,Sat,Fri,Thu,Wed,Tue,Mon\n07:00,0,1,2,3,4,5,45\n08:00,0,0,0,0,0,0,0\n'
    imported = client.post(f"{base}/demand", files={"file": ("variant.csv", report.encode(), "text/csv")})
    assert imported.status_code == 200
    before = imported.json()
    assert len(before["demand"]) == 14
    assert before["demand"][0] == {"schedule_id": original["id"], "weekday": 0, "hour": 7, "transactions": 45}
    assert before["summary"]["total_transactions"] == 60
    assert before["summary"]["required_staff_hours"] == 16
    assert before["summary"]["shortage_hours"] == 14
    changed = client.put(base, json={"name": original["name"], "transactions_per_staff_hour": 50}).json()
    assert changed["summary"]["required_staff_hours"] == 14
    assert changed["summary"]["shortage_hours"] == 12
    assert changed["assignments"] == before["assignments"] == original["assignments"]


@pytest.mark.parametrize("content", [
    b"not a header",
    b"Hour,Money,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday\n7am,1,2,3,4,5,6,7",
    b"Hour,Mon,Tue,Wed,Thu,Fri,Sat,Mon\n7am,1,2,3,4,5,6,7",
    (HEADER + "7am,1,2,3,4,5,6\n").encode(),
    (HEADER + "7am,1,2,-1,4,5,6,7\n").encode(),
    (HEADER + "7am,1,2,1.5,4,5,6,7\n").encode(),
    (HEADER + "7am,1,2,3,4,5,6,7\n7am,1,2,3,4,5,6,7\n").encode(),
    (HEADER + "7am,1,2,3,4,5,6,7\n9am,1,2,3,4,5,6,7\n").encode(),
    (HEADER + "07:30,1,2,3,4,5,6,7\n").encode(),
    b"\xff\xfe\x00\x00",
    b"x" * 1_048_577,
])
def test_rejected_import_keeps_saved_demand_and_roster(client, roster, content):
    base, _ = roster
    saved = client.post(f"{base}/demand/sample").json()
    response = client.post(f"{base}/demand", files={"file": ("bad.csv", content, "text/csv")})
    assert response.status_code in (413, 422)
    assert isinstance(response.json()["detail"], str) and response.json()["detail"]
    assert client.get(base).json() == saved


def test_sample_download_and_upload_have_the_same_hourly_data(client, roster):
    base, original = roster
    downloaded = client.get("/api/sample-demand.csv")
    assert downloaded.status_code == 200
    assert downloaded.content == SAMPLE.read_bytes()
    uploaded = client.post(f"{base}/demand", files={"file": ("sample.csv", downloaded.content, "text/csv")}).json()
    assert len(uploaded["demand"]) == 112
    assert uploaded["summary"]["total_transactions"] == 3058
    assert uploaded["assignments"] == original["assignments"]
