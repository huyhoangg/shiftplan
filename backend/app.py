import os
import hashlib
import json
from copy import deepcopy
from threading import Lock
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .csv_import import ImportProblem, parse_demand
from .db import ROOT, connect, create_schedule, identifier, initialize, read_schedule, replace_demand
from .domain import RosterProblem, evaluate_roster, validate_roster
from .models import AssignmentInput, ScheduleInput, ShiftInput, StaffInput, ProposalInput
from .scheduler import SchedulingFailure, generate_proposal
from .cp_sat import CpSatOptimizer


def create_app(database_path: str | None = None, seed: bool = True, optimizer=None) -> FastAPI:
    database_path = database_path or os.environ.get("SHIFTPLAN_DB", str(ROOT / "data" / "shiftplan.db"))

    @asynccontextmanager
    async def lifespan(app):
        initialize(database_path, seed=seed)
        yield

    app = FastAPI(title="Shiftplan", version="0.1.0", lifespan=lifespan)
    app.state.optimizer = optimizer if optimizer is not None else CpSatOptimizer()
    proposals = {}
    latest_generation = {}
    proposal_lock = Lock()

    def fingerprint(value):
        return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


    def connection():
        with connect(database_path) as db:
            yield db

    DB = Depends(connection)

    def schedule(db, schedule_id: str, editing: bool = False):
        if editing:
            # Acquire the write transaction before validation so concurrent edits
            # cannot both validate against an outdated weekly total.
            db.execute("BEGIN IMMEDIATE")
        value = read_schedule(db, schedule_id)
        if value is None:
            raise HTTPException(404, "Schedule not found.")
        return value

    def find(items, item_id: str, label: str):
        value = next((item for item in items if item["id"] == item_id), None)
        if value is None:
            raise HTTPException(404, f"{label} not found in this schedule.")
        return value

    def response(db, schedule_id: str):
        value = schedule(db, schedule_id)
        value["summary"] = evaluate_roster(value["staff"], value["shifts"], value["assignments"],
                                            value["demand"], value["transactions_per_staff_hour"])
        return value

    @app.exception_handler(RosterProblem)
    async def roster_error(request, exc):
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(ImportProblem)
    async def import_error(request, exc):
        return JSONResponse(status_code=422, content={"detail": str(exc)})

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    @app.get("/api/sample-demand.csv")
    def sample():
        return FileResponse(ROOT / "sample_transaction_interview.csv", media_type="text/csv",
                            filename="sample-demand.csv")

    @app.get("/api/schedules")
    def list_schedules(db=DB):
        return [dict(row) for row in db.execute("SELECT * FROM schedules ORDER BY created_at, rowid")]

    @app.post("/api/schedules", status_code=201)
    def add_schedule(payload: ScheduleInput, db=DB):
        return response(db, create_schedule(db, payload.name, payload.transactions_per_staff_hour))

    @app.get("/api/schedules/{schedule_id}")
    def get_schedule(schedule_id: str, db=DB):
        return response(db, schedule_id)

    @app.put("/api/schedules/{schedule_id}")
    def update_schedule(schedule_id: str, payload: ScheduleInput, db=DB):
        schedule(db, schedule_id, editing=True)
        db.execute("UPDATE schedules SET name=?, transactions_per_staff_hour=? WHERE id=?",
                   (payload.name, payload.transactions_per_staff_hour, schedule_id))
        return response(db, schedule_id)

    @app.delete("/api/schedules/{schedule_id}", status_code=204)
    def delete_schedule(schedule_id: str, db=DB):
        schedule(db, schedule_id, editing=True)
        db.execute("DELETE FROM schedules WHERE id=?", (schedule_id,))

    @app.post("/api/schedules/{schedule_id}/staff", status_code=201)
    def add_staff(schedule_id: str, payload: StaffInput, db=DB):
        schedule(db, schedule_id, editing=True)
        db.execute("INSERT INTO staff VALUES (?, ?, ?, ?)",
                   (identifier(), schedule_id, payload.name, payload.max_hours))
        return response(db, schedule_id)

    @app.put("/api/schedules/{schedule_id}/staff/{staff_id}")
    def update_staff(schedule_id: str, staff_id: str, payload: StaffInput, db=DB):
        value = schedule(db, schedule_id, editing=True)
        find(value["staff"], staff_id, "Staff member")
        proposed = [({**person, **payload.model_dump()} if person["id"] == staff_id else person)
                    for person in value["staff"]]
        validate_roster(proposed, value["shifts"], value["assignments"])
        db.execute("UPDATE staff SET name=?, max_hours=? WHERE id=?", (payload.name, payload.max_hours, staff_id))
        return response(db, schedule_id)

    @app.delete("/api/schedules/{schedule_id}/staff/{staff_id}")
    def delete_staff(schedule_id: str, staff_id: str, db=DB):
        value = schedule(db, schedule_id, editing=True)
        find(value["staff"], staff_id, "Staff member")
        db.execute("DELETE FROM staff WHERE id=?", (staff_id,))
        return response(db, schedule_id)

    @app.post("/api/schedules/{schedule_id}/shifts", status_code=201)
    def add_shift(schedule_id: str, payload: ShiftInput, db=DB):
        schedule(db, schedule_id, editing=True)
        db.execute("INSERT INTO shifts VALUES (?, ?, ?, ?, ?, ?)",
                   (identifier(), schedule_id, payload.name, payload.start_hour, payload.end_hour, payload.color))
        return response(db, schedule_id)

    @app.put("/api/schedules/{schedule_id}/shifts/{shift_id}")
    def update_shift(schedule_id: str, shift_id: str, payload: ShiftInput, db=DB):
        value = schedule(db, schedule_id, editing=True)
        find(value["shifts"], shift_id, "Shift")
        proposed = [({**shift, **payload.model_dump()} if shift["id"] == shift_id else shift)
                    for shift in value["shifts"]]
        validate_roster(value["staff"], proposed, value["assignments"])
        db.execute("UPDATE shifts SET name=?, start_hour=?, end_hour=?, color=? WHERE id=?",
                   (payload.name, payload.start_hour, payload.end_hour, payload.color, shift_id))
        return response(db, schedule_id)

    @app.delete("/api/schedules/{schedule_id}/shifts/{shift_id}")
    def delete_shift(schedule_id: str, shift_id: str, db=DB):
        value = schedule(db, schedule_id, editing=True)
        find(value["shifts"], shift_id, "Shift")
        db.execute("DELETE FROM shifts WHERE id=?", (shift_id,))
        return response(db, schedule_id)

    def write_assignment(db, schedule_id, payload, assignment_id=None):
        value = schedule(db, schedule_id, editing=True)
        if assignment_id:
            find(value["assignments"], assignment_id, "Assignment")
        proposed = {"id": assignment_id or identifier(), "schedule_id": schedule_id, **payload.model_dump()}
        assignments = [item for item in value["assignments"] if item["id"] != assignment_id] + [proposed]
        validate_roster(value["staff"], value["shifts"], assignments)
        if assignment_id:
            db.execute("UPDATE assignments SET staff_id=?, shift_id=?, weekday=? WHERE id=?",
                       (payload.staff_id, payload.shift_id, payload.weekday, assignment_id))
        else:
            db.execute("INSERT INTO assignments VALUES (?, ?, ?, ?, ?)",
                       (proposed["id"], schedule_id, payload.staff_id, payload.shift_id, payload.weekday))
        return response(db, schedule_id)

    @app.post("/api/schedules/{schedule_id}/assignments", status_code=201)
    def add_assignment(schedule_id: str, payload: AssignmentInput, db=DB):
        return write_assignment(db, schedule_id, payload)

    @app.put("/api/schedules/{schedule_id}/assignments/{assignment_id}")
    def update_assignment(schedule_id: str, assignment_id: str, payload: AssignmentInput, db=DB):
        return write_assignment(db, schedule_id, payload, assignment_id)

    @app.delete("/api/schedules/{schedule_id}/assignments/{assignment_id}")
    def delete_assignment(schedule_id: str, assignment_id: str, db=DB):
        value = schedule(db, schedule_id, editing=True)
        find(value["assignments"], assignment_id, "Assignment")
        db.execute("DELETE FROM assignments WHERE id=?", (assignment_id,))
        return response(db, schedule_id)

    @app.delete("/api/schedules/{schedule_id}/assignments")
    def clear_roster(schedule_id: str, db=DB):
        schedule(db, schedule_id, editing=True)
        db.execute("DELETE FROM assignments WHERE schedule_id=?", (schedule_id,))
        return response(db, schedule_id)

    @app.post("/api/schedules/{schedule_id}/demand")
    def upload_demand(schedule_id: str, file: Annotated[UploadFile, File()], db=DB):
        content = file.file.read(1_048_577)
        if len(content) > 1_048_576:
            raise HTTPException(413, "CSV uploads must be smaller than 1 MB.")
        parsed = parse_demand(content)
        schedule(db, schedule_id, editing=True)
        replace_demand(db, schedule_id, parsed)
        return response(db, schedule_id)

    @app.post("/api/schedules/{schedule_id}/demand/sample")
    def load_sample_demand(schedule_id: str, db=DB):
        parsed = parse_demand((ROOT / "sample_transaction_interview.csv").read_bytes())
        schedule(db, schedule_id, editing=True)
        replace_demand(db, schedule_id, parsed)
        return response(db, schedule_id)

    @app.post("/api/schedules/{schedule_id}/auto-schedule")
    def auto_schedule(schedule_id: str, db=DB):
        # One consistent snapshot across the schedule and its owned tables.
        db.execute("BEGIN")
        value = schedule(db, schedule_id)
        snapshot = fingerprint(value)
        db.rollback()
        proposal_id = identifier()
        with proposal_lock:
            latest_generation[schedule_id] = proposal_id
        try:
            proposal = generate_proposal(value, app.state.optimizer)
        except SchedulingFailure as exc:
            raise HTTPException(422, str(exc)) from exc
        except Exception as exc:
            raise HTTPException(503, "Auto-schedule could not complete. Try again. Your saved roster was preserved.") from exc
        proposal["id"] = proposal_id
        with proposal_lock:
            if latest_generation.get(schedule_id) != proposal_id:
                raise HTTPException(409, "A newer generation superseded this request. Review the latest proposal.")
            # Keep only the latest preview for each Schedule; proposals are ephemeral.
            proposals[schedule_id] = (snapshot, deepcopy(proposal))
        return proposal

    @app.post("/api/schedules/{schedule_id}/auto-schedule/apply")
    def apply_proposal(schedule_id: str, payload: ProposalInput, db=DB):
        value = schedule(db, schedule_id, editing=True)
        with proposal_lock:
            stored = proposals.get(schedule_id)
            if stored is None or stored[1]["id"] != payload.proposal_id:
                raise HTTPException(409, "This preview is no longer available. Generate a new proposal.")
            snapshot, proposal = stored
        if fingerprint(value) != snapshot:
            raise HTTPException(409, "The schedule changed after generation. Generate a new proposal before applying.")
        assignments = proposal["schedule"]["assignments"]
        validate_roster(value["staff"], value["shifts"], assignments)
        db.execute("DELETE FROM assignments WHERE schedule_id=?", (schedule_id,))
        db.executemany("INSERT INTO assignments VALUES (?, ?, ?, ?, ?)",
                       [(a["id"], schedule_id, a["staff_id"], a["shift_id"], a["weekday"]) for a in assignments])
        # Commit before acknowledging Apply; keep the proposal available if commit fails.
        db.commit()
        with proposal_lock:
            if proposals.get(schedule_id) == stored:
                proposals.pop(schedule_id)
        return response(db, schedule_id)

    if (ROOT / "dist").is_dir():
        app.mount("/", StaticFiles(directory=ROOT / "dist", html=True), name="frontend")
    return app


app = create_app()
