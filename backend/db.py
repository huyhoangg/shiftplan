import sqlite3
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from .csv_import import parse_demand

ROOT = Path(__file__).resolve().parent.parent


def identifier() -> str:
    return uuid4().hex


@contextmanager
def connect(path: str):
    connection = sqlite3.connect(path, timeout=10, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        with connection:
            yield connection
    finally:
        connection.close()


def initialize(path: str, seed: bool = True):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with connect(path) as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS schedules (
                id TEXT PRIMARY KEY, name TEXT NOT NULL,
                transactions_per_staff_hour INTEGER NOT NULL CHECK(transactions_per_staff_hour > 0),
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS staff (
                id TEXT PRIMARY KEY, schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
                name TEXT NOT NULL, max_hours REAL NOT NULL CHECK(max_hours >= 0)
            );
            CREATE TABLE IF NOT EXISTS shifts (
                id TEXT PRIMARY KEY, schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
                name TEXT NOT NULL, start_hour INTEGER NOT NULL, end_hour INTEGER NOT NULL, color TEXT NOT NULL,
                CHECK(start_hour >= 0 AND end_hour <= 24 AND start_hour < end_hour)
            );
            CREATE TABLE IF NOT EXISTS demand (
                schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
                weekday INTEGER NOT NULL CHECK(weekday BETWEEN 0 AND 6),
                hour INTEGER NOT NULL CHECK(hour BETWEEN 0 AND 23),
                transactions INTEGER NOT NULL CHECK(transactions >= 0),
                PRIMARY KEY(schedule_id, weekday, hour)
            );
            CREATE TABLE IF NOT EXISTS assignments (
                id TEXT PRIMARY KEY, schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
                staff_id TEXT NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
                shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
                weekday INTEGER NOT NULL CHECK(weekday BETWEEN 0 AND 6),
                UNIQUE(staff_id, shift_id, weekday)
            );
            CREATE INDEX IF NOT EXISTS staff_schedule ON staff(schedule_id);
            CREATE INDEX IF NOT EXISTS shifts_schedule ON shifts(schedule_id);
            CREATE INDEX IF NOT EXISTS assignments_schedule ON assignments(schedule_id);
        """)
        if seed and not db.execute("SELECT 1 FROM metadata WHERE key='seeded'").fetchone():
            seed_demo(db)
            db.execute("INSERT INTO metadata VALUES ('seeded', '1')")


def create_schedule(db, name: str, transactions_per_staff_hour: int = 20) -> str:
    schedule_id = identifier()
    db.execute("INSERT INTO schedules(id, name, transactions_per_staff_hour) VALUES (?, ?, ?)",
               (schedule_id, name, transactions_per_staff_hour))
    for name, start, end, color in [("Morning", 7, 15, "violet"), ("Evening", 15, 23, "teal")]:
        db.execute("INSERT INTO shifts VALUES (?, ?, ?, ?, ?, ?)",
                   (identifier(), schedule_id, name, start, end, color))
    return schedule_id


def replace_demand(db, schedule_id: str, demand: list[dict]):
    db.execute("DELETE FROM demand WHERE schedule_id=?", (schedule_id,))
    db.executemany("INSERT INTO demand VALUES (?, ?, ?, ?)",
                   [(schedule_id, item["weekday"], item["hour"], item["transactions"]) for item in demand])


def seed_demo(db):
    schedule_id = create_schedule(db, "Main store · Demo week")
    names = ["Alex Morgan", "Jamie Chen", "Taylor Nguyen", "Jordan Lee",
             "Casey Tran", "Riley Park", "Sam Wilson", "Avery Pham"]
    people = []
    for name in names:
        person_id = identifier()
        people.append(person_id)
        db.execute("INSERT INTO staff VALUES (?, ?, ?, ?)", (person_id, schedule_id, name, 40))
    shifts = list(db.execute("SELECT id FROM shifts WHERE schedule_id=? ORDER BY start_hour", (schedule_id,)))
    # A hand-authored demo roster, not an optimizer. Indices refer to names above.
    fixture = [([0, 1, 2], [3, 4]), ([5, 6, 7], [0, 1]), ([2, 3, 4], [5, 6]),
               ([7, 0, 1], [2, 3]), ([4, 5, 6, 7], [0, 1]), ([2, 3, 4], [5, 6]),
               ([7, 0, 1], [2, 3])]
    for day, daily in enumerate(fixture):
        for shift_index, person_indices in enumerate(daily):
            for person_index in person_indices:
                db.execute("INSERT INTO assignments VALUES (?, ?, ?, ?, ?)",
                           (identifier(), schedule_id, people[person_index], shifts[shift_index]["id"], day))
    replace_demand(db, schedule_id, parse_demand((ROOT / "sample_transaction_interview.csv").read_bytes()))


def read_schedule(db, schedule_id: str) -> dict | None:
    row = db.execute("SELECT * FROM schedules WHERE id=?", (schedule_id,)).fetchone()
    if row is None:
        return None
    result = dict(row)
    orders = {"staff": "rowid", "shifts": "start_hour, end_hour, name",
              "assignments": "weekday, rowid", "demand": "weekday, hour"}
    for table, ordering in orders.items():
        result[table] = [dict(item) for item in db.execute(
            f"SELECT * FROM {table} WHERE schedule_id=? ORDER BY {ordering}", (schedule_id,))]
    return result
