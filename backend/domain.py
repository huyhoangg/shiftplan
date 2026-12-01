"""Roster rules and metrics shared by every product workflow.

These functions have no database, HTTP, or optimizer dependency.
"""

from collections import defaultdict
from math import ceil


class RosterProblem(ValueError):
    pass


def validate_roster(staff: list[dict], shifts: list[dict], assignments: list[dict]) -> None:
    people = {person["id"]: person for person in staff}
    definitions = {shift["id"]: shift for shift in shifts}
    hours = defaultdict(float)
    occupied = defaultdict(list)
    for assignment in assignments:
        person = people.get(assignment["staff_id"])
        shift = definitions.get(assignment["shift_id"])
        if person is None or shift is None:
            raise RosterProblem("The selected person or shift does not belong to this schedule.")
        hours[person["id"]] += shift["end_hour"] - shift["start_hour"]
        if hours[person["id"]] > person["max_hours"] + 1e-9:
            raise RosterProblem(
                f"{person['name']} would work {hours[person['id']]:g}h, exceeding their "
                f"{person['max_hours']:g}h weekly limit. Remove or reassign a shift first."
            )
        intervals = occupied[(person["id"], assignment["weekday"])]
        if any(shift["start_hour"] < end and start < shift["end_hour"] for start, end in intervals):
            raise RosterProblem(f"{person['name']} already has a shift overlapping this time.")
        intervals.append((shift["start_hour"], shift["end_hour"]))


def evaluate_roster(staff: list[dict], shifts: list[dict], assignments: list[dict],
                    demand: list[dict], transactions_per_staff_hour: int) -> dict:
    definitions = {shift["id"]: shift for shift in shifts}
    assigned_hours = defaultdict(float)
    coverage = defaultdict(int)
    visible_hours = {item["hour"] for item in demand}
    for assignment in assignments:
        shift = definitions[assignment["shift_id"]]
        assigned_hours[assignment["staff_id"]] += shift["end_hour"] - shift["start_hour"]
        for hour in range(shift["start_hour"], shift["end_hour"]):
            coverage[(assignment["weekday"], hour)] += 1
            visible_hours.add(hour)
    transaction_counts = {(item["weekday"], item["hour"]): item["transactions"] for item in demand}
    cells = []
    for day in range(7):
        for hour in sorted(visible_hours or range(7, 23)):
            key = (day, hour)
            transactions = transaction_counts.get(key, 0)
            required = max(1, ceil(transactions / transactions_per_staff_hour)) if key in transaction_counts else 0
            assigned = coverage[key]
            cells.append({
                "weekday": day, "hour": hour, "transactions": transactions,
                "required": required, "assigned": assigned,
                "shortage": max(0, required - assigned),
                "transactions_per_staff_hour": transactions / assigned if assigned and demand else None,
            })
    total_hours = sum(assigned_hours.values())
    total_transactions = sum(item["transactions"] for item in demand)
    required_hours = sum(cell["required"] for cell in cells)
    covered_hours = sum(min(cell["assigned"], cell["required"]) for cell in cells)
    ratios = [cell["transactions_per_staff_hour"] for cell in cells
              if cell["transactions_per_staff_hour"] is not None]
    per_staff = [{
        "staff_id": person["id"], "hours": assigned_hours[person["id"]],
        "max_hours": person["max_hours"],
        "utilization": assigned_hours[person["id"]] / person["max_hours"] if person["max_hours"] else 0,
    } for person in staff]
    daily = []
    for day in range(7):
        group = [cell for cell in cells if cell["weekday"] == day]
        need = sum(cell["required"] for cell in group)
        covered = sum(min(cell["required"], cell["assigned"]) for cell in group)
        daily.append({
            "weekday": day,
            "transactions": sum(cell["transactions"] for cell in group),
            "staff_hours": sum(cell["assigned"] for cell in group),
            "required_staff_hours": need,
            "shortage_hours": need - covered,
            "coverage": covered / need if need else None,
            "assignments": sum(item["weekday"] == day for item in assignments),
        })
    return {
        "has_demand": bool(demand), "total_transactions": total_transactions,
        "staff_hours": total_hours, "weekly_capacity": sum(person["max_hours"] for person in staff),
        "required_staff_hours": required_hours, "shortage_hours": required_hours - covered_hours,
        "coverage": covered_hours / required_hours if required_hours else None,
        "overall_ratio": total_transactions / total_hours if total_hours and demand else None,
        "mean_staffed_cell_ratio": sum(ratios) / len(ratios) if ratios else None,
        "per_staff": per_staff, "daily": daily, "hourly": cells,
    }
