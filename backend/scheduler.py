"""Scheduling input/output and authoritative validation, independent of solver and storage."""
from dataclasses import asdict, dataclass
from typing import Protocol
from uuid import uuid4

from pydantic import ValidationError

from .domain import evaluate_roster, validate_roster
from .models import AssignmentInput


@dataclass(frozen=True)
class StaffLimit:
    id: str
    max_hours: float


@dataclass(frozen=True)
class ShiftWindow:
    id: str
    start_hour: int
    end_hour: int


@dataclass(frozen=True)
class HourlyRequirement:
    weekday: int
    hour: int
    required: int
    transactions: int


@dataclass(frozen=True)
class SchedulingProblem:
    staff: tuple[StaffLimit, ...]
    shifts: tuple[ShiftWindow, ...]
    demand: tuple[HourlyRequirement, ...]


@dataclass(frozen=True)
class ProposedAssignment:
    staff_id: str
    shift_id: str
    weekday: int


@dataclass(frozen=True)
class OptimizationResult:
    assignments: tuple[ProposedAssignment, ...] | None
    status: str
    termination: str
    seconds: float = 0
    completed_objectives: tuple[str, ...] = ()


class Optimizer(Protocol):
    def optimize(self, problem: SchedulingProblem) -> OptimizationResult: ...


class SchedulingFailure(ValueError):
    pass


def generate_proposal(schedule: dict, optimizer: Optimizer) -> dict:
    for key, message in [('demand', 'Import hourly demand'), ('staff', 'Add staff members'),
                         ('shifts', 'Add shift definitions')]:
        if not schedule[key]:
            raise SchedulingFailure(f'{message} before using Auto-schedule.')
    baseline = evaluate_roster(schedule['staff'], schedule['shifts'], [], schedule['demand'],
                               schedule['transactions_per_staff_hour'])
    problem = SchedulingProblem(
        tuple(StaffLimit(p['id'], p['max_hours']) for p in schedule['staff']),
        tuple(ShiftWindow(s['id'], s['start_hour'], s['end_hour']) for s in schedule['shifts']),
        tuple(HourlyRequirement(c['weekday'], c['hour'], c['required'], c['transactions'])
              for c in baseline['hourly'] if c['required']),
    )
    result = optimizer.optimize(problem)
    if result.assignments is None:
        raise SchedulingFailure(f'No valid proposal was found ({result.termination}). Try again or adjust the inputs.')
    if result.status not in ('optimal', 'feasible'):
        raise SchedulingFailure('The optimizer returned an inconsistent solution status. Generate a new proposal.')
    try:
        assignments = [AssignmentInput.model_validate(asdict(item)).model_dump()
                       for item in result.assignments]
        validate_roster(schedule['staff'], schedule['shifts'], assignments)
    except (TypeError, ValueError, AttributeError, ValidationError) as exc:
        raise SchedulingFailure('The optimizer returned an invalid roster. The saved roster was preserved.') from exc
    summary = evaluate_roster(schedule['staff'], schedule['shifts'], assignments, schedule['demand'],
                              schedule['transactions_per_staff_hour'])
    # Presentation-only identities let the same proposal be displayed and then saved exactly.
    assignments.sort(key=lambda item: item["weekday"])
    assignments = [{**a, 'id': uuid4().hex, 'schedule_id': schedule['id']} for a in assignments]
    return {'schedule': {**schedule, 'assignments': assignments, 'summary': summary},
            'summary': summary, 'status': result.status, 'termination': result.termination,
            'solve_seconds': result.seconds, 'completed_objectives': result.completed_objectives}
