import pytest


@pytest.fixture
def worked_example(client):
    state = client.post("/api/schedules", json={"name": "Worked metrics"}).json()
    base = f"/api/schedules/{state['id']}"
    for name, limit in [("An", 20), ("Binh", 40), ("Chi", 40), ("Off", 0)]:
        state = client.post(f"{base}/staff", json={"name": name, "max_hours": limit}).json()
    for name, start, end in [("Early", 7, 8), ("Late", 8, 9), ("Before open", 6, 7)]:
        state = client.post(f"{base}/shifts", json={"name": name, "start_hour": start, "end_hour": end}).json()
    shifts = {shift["name"]: shift["id"] for shift in state["shifts"]}
    for index, shift in [(0, "Early"), (1, "Late"), (2, "Late")]:
        state = client.post(f"{base}/assignments", json={
            "staff_id": state["staff"][index]["id"], "shift_id": shifts[shift], "weekday": 0,
        }).json()
    return base, state, shifts


def import_example(client, base):
    report = b"Hour,Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,10,0,0,0,0,0,0\n8am,30,0,0,0,0,0,0\n9am,50,0,0,0,0,0,0\n"
    response = client.post(f"{base}/demand", files={"file": ("worked.csv", report, "text/csv")})
    assert response.status_code == 200
    return response.json()


def test_exact_aggregate_ratios_and_overstaffing_do_not_erase_a_gap(client, worked_example):
    base, state, shifts = worked_example
    summary = import_example(client, base)["summary"]
    assert summary["total_transactions"] == 90
    assert summary["staff_hours"] == 3
    assert summary["overall_ratio"] == 30
    assert summary["mean_staffed_cell_ratio"] == 12.5
    assert summary["coverage"] == 0.125
    assert summary["required_staff_hours"] == 24
    assert summary["shortage_hours"] == 21
    assert summary["daily"][0]["transactions"] == 90
    assert summary["daily"][0]["staff_hours"] == 3
    assert [cell["transactions_per_staff_hour"] for cell in summary["hourly"] if cell["weekday"] == 0] == [10, 15, None]
    assert [person["utilization"] for person in summary["per_staff"]] == [0.05, 0.025, 0.025, 0]
    extra = client.post(f"{base}/assignments", json={
        "staff_id": state["staff"][0]["id"], "shift_id": shifts["Late"], "weekday": 0,
    }).json()["summary"]
    assert extra["staff_hours"] == 4
    assert extra["coverage"] == 0.125 and extra["shortage_hours"] == 21
    assert extra["overall_ratio"] == 22.5 and extra["mean_staffed_cell_ratio"] == 10


def test_outside_open_hours_count_as_work_and_staffed_zero_cells_in_the_mean(client, worked_example):
    base, state, shifts = worked_example
    import_example(client, base)
    summary = client.post(f"{base}/assignments", json={
        "staff_id": state["staff"][0]["id"], "shift_id": shifts["Before open"], "weekday": 0,
    }).json()["summary"]
    assert summary["staff_hours"] == 4 and summary["overall_ratio"] == 22.5
    assert summary["mean_staffed_cell_ratio"] == pytest.approx(8.333333333333334)
    assert summary["required_staff_hours"] == 24 and summary["shortage_hours"] == 21
    cell = next(cell for cell in summary["hourly"] if cell["weekday"] == 0 and cell["hour"] == 6)
    assert cell == {"weekday": 0, "hour": 6, "transactions": 0, "required": 0, "assigned": 1,
                    "shortage": 0, "transactions_per_staff_hour": 0}
    assert summary["per_staff"][0]["hours"] == 2
    assert summary["per_staff"][0]["utilization"] == 0.1


def test_no_demand_and_zero_transactions_are_distinct_and_zero_denominators_are_safe(client, worked_example):
    base, state, _ = worked_example
    summary = state["summary"]
    assert summary["staff_hours"] == 3
    assert summary["coverage"] is summary["overall_ratio"] is summary["mean_staffed_cell_ratio"] is None
    report = b"Hour,Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,0,0,0,0,0,0,0\n8am,0,0,0,0,0,0,0\n"
    summary = client.post(f"{base}/demand", files={"file": ("zero.csv", report, "text/csv")}).json()["summary"]
    assert summary["has_demand"] is True
    assert summary["overall_ratio"] == summary["mean_staffed_cell_ratio"] == 0
    assert summary["required_staff_hours"] == 14
    cleared = client.delete(f"{base}/assignments").json()["summary"]
    assert cleared["overall_ratio"] is cleared["mean_staffed_cell_ratio"] is None
    assert cleared["coverage"] == 0 and cleared["shortage_hours"] == 14
