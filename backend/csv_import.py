"""Normalize the supplied report layout into weekday/hour transaction counts."""

import csv
import io
import re

DAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
FULL_DAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")


class ImportProblem(ValueError):
    pass


def parse_hour(label: str) -> int:
    label = label.strip().lower().replace(" ", "")
    match = re.fullmatch(r"(\d{1,2})(?::(\d{2}))?(am|pm)?", label)
    if not match:
        raise ImportProblem(f"Unrecognized hour: {label!r}. Use 7am or 07:00.")
    hour, minute, period = match.groups()
    hour = int(hour)
    if minute and minute != "00":
        raise ImportProblem("Only whole-hour demand intervals are supported.")
    if period:
        if not 1 <= hour <= 12:
            raise ImportProblem(f"Invalid 12-hour time: {label}.")
        return hour % 12 + (12 if period == "pm" else 0)
    if not 0 <= hour <= 23:
        raise ImportProblem(f"Invalid hour: {label}.")
    return hour


def parse_demand(content: bytes) -> list[dict]:
    try:
        rows = list(csv.reader(io.StringIO(content.decode("utf-8-sig")), strict=True))
    except (UnicodeDecodeError, csv.Error) as exc:
        raise ImportProblem("Upload a valid UTF-8 CSV file.") from exc
    header_index = None
    weekdays = []
    for index, row in enumerate(rows):
        if len(row) != 8:
            continue
        # Recognize the complete weekday token, allowing a following date label.
        tokens = [re.match(r"([a-z]+)(?=$|[\s,./-])", cell.strip(), re.I) for cell in row[1:]]
        labels = []
        for token in tokens:
            name = token.group(1).title() if token else ""
            labels.append(DAYS[FULL_DAYS.index(name)] if name in FULL_DAYS else name)
        if all(label in DAYS for label in labels):
            if len(set(labels)) != 7:
                raise ImportProblem("The header must contain each weekday exactly once.")
            header_index, weekdays = index, [DAYS.index(label) for label in labels]
            break
    if header_index is None:
        raise ImportProblem("Expected an hour column followed by seven weekday columns (Mon–Sun).")
    demand, hours = [], set()
    for number, row in enumerate(rows[header_index + 1:], start=header_index + 2):
        if not row or all(not cell.strip() for cell in row):
            continue
        if len(row) != 8:
            raise ImportProblem(f"Row {number}: expected an hour and seven transaction counts.")
        hour = parse_hour(row[0])
        if hour in hours:
            raise ImportProblem(f"Row {number}: hour {hour:02}:00 appears more than once.")
        hours.add(hour)
        for day, cell in zip(weekdays, row[1:]):
            if not re.fullmatch(r"\d+", cell.strip()):
                raise ImportProblem(f"Row {number}, {DAYS[day]}: transactions must be a non-negative integer.")
            value = int(cell.strip())
            if value > 1_000_000:
                raise ImportProblem(f"Row {number}: transaction count is too large (maximum 1,000,000).")
            demand.append({"weekday": day, "hour": hour, "transactions": value})
    if not hours:
        raise ImportProblem("The CSV does not contain any hourly demand rows.")
    if sorted(hours) != list(range(min(hours), max(hours) + 1)):
        raise ImportProblem("Demand hours must be consecutive; include zero counts for quiet hours.")
    return sorted(demand, key=lambda item: (item["weekday"], item["hour"]))
