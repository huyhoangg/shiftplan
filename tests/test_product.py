from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.csv_import import ImportProblem, parse_demand
from backend.domain import evaluate_roster

SAMPLE = Path(__file__).resolve().parent.parent / "sample_transaction_interview.csv"


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(str(tmp_path / "product.db"), seed=False)) as client:
        yield client


def setup_roster(client, limit=40):
    schedule = client.post("/api/schedules", json={"name": "Test store"}).json()
    base = f"/api/schedules/{schedule['id']}"
    schedule = client.post(f"{base}/staff", json={"name": "Alex", "max_hours": limit}).json()
    return base, schedule, schedule["staff"][0]["id"], schedule["shifts"][0]["id"]


def assign(client, base, staff, shift, day=0):
    return client.post(f"{base}/assignments", json={"staff_id": staff, "shift_id": shift, "weekday": day})


def test_supplied_csv_bom_preamble_and_weekday_order():
    cells = parse_demand(SAMPLE.read_bytes())
    assert len(cells) == 112
    assert sum(cell["transactions"] for cell in cells) == 3058
    assert cells[0] == {"weekday": 0, "hour": 7, "transactions": 12}
    assert next(cell for cell in cells if cell["weekday"] == 4 and cell["hour"] == 13)["transactions"] == 64


@pytest.mark.parametrize("csv", [
    b"not a report",
    b",Mon,Tue,Wed,Thu,Fri,Sat,Mon\n7am,1,2,3,4,5,6,7",
    b",Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,1,2,-3,4,5,6,7",
    b",Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,1,2,3.5,4,5,6,7",
    b",Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7:30,1,2,3,4,5,6,7",
    b",Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,1,2,3,4,5,6,7\n9am,1,2,3,4,5,6,7",
    b",Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,1,2,3,4,5,6,7\n7am,1,2,3,4,5,6,7",
])
def test_bad_csv_rejected(csv):
    with pytest.raises(ImportProblem):
        parse_demand(csv)


def test_zero_demand_and_twenty_four_hour_labels():
    values = parse_demand(b"Hour,Sunday,Monday,Tuesday,Wednesday,Thursday,Friday,Saturday\n00:00,0,0,0,0,0,0,0")
    assert len(values) == 7 and all(item["hour"] == 0 for item in values)


def test_weekly_cap_rejection_is_atomic(client):
    base, schedule, person, shift = setup_roster(client, limit=8)
    assert assign(client, base, person, shift).status_code == 201
    failed = assign(client, base, person, shift, 1)
    assert failed.status_code == 409 and "weekly limit" in failed.json()["detail"]
    stored = client.get(base).json()
    assert len(stored["assignments"]) == 1
    assert stored["summary"]["staff_hours"] == 8


def test_overlap_blocked_but_adjacent_shifts_allowed(client):
    base, schedule, person, morning = setup_roster(client)
    overlapping = client.post(f"{base}/shifts", json={"name": "Midday", "start_hour": 12, "end_hour": 18}).json()["shifts"][1]["id"]
    assert assign(client, base, person, morning).status_code == 201
    failed = assign(client, base, person, overlapping)
    assert failed.status_code == 409 and "overlapping" in failed.json()["detail"]
    evening = next(item["id"] for item in schedule["shifts"] if item["start_hour"] == 15)
    assert assign(client, base, person, evening).status_code == 201


def test_lowering_cap_below_assigned_hours_keeps_old_value(client):
    base, schedule, person, shift = setup_roster(client)
    assign(client, base, person, shift)
    failed = client.put(f"{base}/staff/{person}", json={"name": "Alex", "max_hours": 4})
    assert failed.status_code == 409
    assert client.get(base).json()["staff"][0]["max_hours"] == 40


def test_shift_edit_revalidates_existing_assignments(client):
    base, schedule, person, morning = setup_roster(client)
    evening = schedule["shifts"][1]["id"]
    assign(client, base, person, morning)
    assign(client, base, person, evening)
    failed = client.put(f"{base}/shifts/{morning}", json={"name": "Morning", "start_hour": 7, "end_hour": 16})
    assert failed.status_code == 409
    assert client.get(base).json()["shifts"][0]["end_hour"] == 15


def test_atomic_reassignment_and_schedule_isolation(client):
    base, schedule, person, shift = setup_roster(client)
    first = assign(client, base, person, shift).json()["assignments"][0]
    schedule = client.post(f"{base}/staff", json={"name": "Jamie", "max_hours": 16}).json()
    other = schedule["staff"][1]["id"]
    updated = client.put(f"{base}/assignments/{first['id']}", json={"staff_id": other, "shift_id": shift, "weekday": 2})
    assert updated.status_code == 200
    assert updated.json()["assignments"][0]["staff_id"] == other
    other_base, other_schedule, outsider, outsider_shift = setup_roster(client)
    assert assign(client, base, outsider, shift).status_code == 409
    assert assign(client, other_base, other_schedule["staff"][0]["id"], shift).status_code == 409
    assert client.get(other_base).json()["assignments"] == []


def test_bad_import_preserves_existing_data(client):
    base, *_ = setup_roster(client)
    good = client.post(f"{base}/demand", files={"file": ("sample.csv", SAMPLE.read_bytes(), "text/csv")})
    assert good.status_code == 200
    failed = client.post(f"{base}/demand", files={"file": ("bad.csv", b"broken", "text/csv")})
    assert failed.status_code == 422
    assert client.get(base).json()["summary"]["total_transactions"] == 3058


def test_remove_assignment_updates_shortage_immediately(client):
    base, schedule, person, shift = setup_roster(client)
    client.post(f"{base}/demand/sample")
    state = assign(client, base, person, shift).json()
    before = state["summary"]["shortage_hours"]
    updated = client.delete(f"{base}/assignments/{state['assignments'][0]['id']}").json()
    assert updated["summary"]["shortage_hours"] == before + 8
    assert updated["summary"]["overall_ratio"] is None
    assert updated["summary"]["mean_staffed_cell_ratio"] is None


def test_ratios_use_different_denominators_and_exclude_unstaffed_cells():
    staff = [{"id": name, "name": name, "max_hours": 40} for name in "abc"]
    shifts = [{"id": "early", "start_hour": 7, "end_hour": 8}, {"id": "late", "start_hour": 8, "end_hour": 9}]
    assignments = [{"staff_id": "a", "shift_id": "early", "weekday": 0},
                   {"staff_id": "b", "shift_id": "late", "weekday": 0},
                   {"staff_id": "c", "shift_id": "late", "weekday": 0}]
    demand = [{"weekday": 0, "hour": hour, "transactions": transactions} for hour, transactions in [(7, 10), (8, 30), (9, 50)]]
    summary = evaluate_roster(staff, shifts, assignments, demand, 20)
    assert summary["staff_hours"] == 3
    assert summary["overall_ratio"] == 30  # (10 + 30 + 50) / 3
    assert summary["mean_staffed_cell_ratio"] == 12.5  # (10/1 + 30/2) / 2
    assert summary["shortage_hours"] == 3


def test_deletion_cascades_only_within_its_schedule(client):
    base, schedule, person, shift = setup_roster(client)
    assign(client, base, person, shift)
    second_base, *_ = setup_roster(client)
    state = client.delete(f"{base}/staff/{person}").json()
    assert not state["assignments"] and not state["staff"]
    assert len(client.get(second_base).json()["staff"]) == 1
    assert client.delete(base).status_code == 204
    assert client.get(base).status_code == 404
    assert client.get(second_base).status_code == 200


def test_concurrent_assignments_cannot_overrun_cap(client):
    base, schedule, person, shift = setup_roster(client, limit=8)
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda day: assign(client, base, person, shift, day), [0, 1]))
    assert sorted(response.status_code for response in responses) == [201, 409]
    assert client.get(base).json()["summary"]["staff_hours"] == 8


def test_seed_is_valid_and_not_recreated_after_user_deletes_it(tmp_path):
    path = str(tmp_path / "seed.db")
    with TestClient(create_app(path)) as client:
        initial = client.get("/api/schedules").json()[0]
        state = client.get(f"/api/schedules/{initial['id']}").json()
        assert state["summary"]["coverage"] == 1
        assert state["summary"]["staff_hours"] == 288
        assert all(item["hours"] <= item["max_hours"] for item in state["summary"]["per_staff"])
        client.delete(f"/api/schedules/{initial['id']}")
    with TestClient(create_app(path)) as client:
        assert client.get("/api/schedules").json() == []


@pytest.mark.parametrize("payload", [
    {"name": "Night", "start_hour": 23, "end_hour": 7},
    {"name": "Partial", "start_hour": 7.5, "end_hour": 15},
    {"name": "", "start_hour": 7, "end_hour": 15},
])
def test_unsupported_shifts_rejected(client, payload):
    base, *_ = setup_roster(client)
    assert client.post(f"{base}/shifts", json=payload).status_code == 422


def test_data_persists_across_application_restart(tmp_path):
    path = str(tmp_path / "persist.db")
    with TestClient(create_app(path, seed=False)) as client:
        base, schedule, person, shift = setup_roster(client)
        assign(client, base, person, shift)
    with TestClient(create_app(path, seed=False)) as client:
        restored = client.get(base).json()
        assert len(restored["assignments"]) == 1
        assert restored["summary"]["staff_hours"] == 8
