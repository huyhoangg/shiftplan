# Scheduler and optimizer

The confirmed architectural requirement is a separate scheduler with a replaceable optimizer. This document proposes the interface and flow; the remaining business policies in the design interview are still open.

## Flow

1. The application loads the schedule's staff, demand, shift definitions, and agreed policy settings.
2. The scheduler constructs an immutable `SchedulingProblem` using plain Python domain values, without HTTP or database objects. Demand conversion happens here, outside the optimizer.
3. An injected optimizer proposes assignments for that problem.
4. The shared domain validator checks every proposed assignment against the current problem. Invalid output is rejected before persistence; optimizer output is not trusted simply because it came from an algorithm.
5. The shared evaluator computes coverage shortages, assigned hours, utilization, and the required transaction/staff-hour summaries from the assignments and demand.
6. The application persists an accepted plan according to the agreed regeneration policy and returns the plan and its evaluation.

An unmet coverage target is a reported shortage, not permission to exceed a weekly maximum. A heuristic leaving uncovered demand does not prove that full coverage is impossible.

## Optimizer interface

```python
class Optimizer(Protocol):
    def optimize(self, problem: SchedulingProblem) -> OptimizationResult: ...
```

The problem contains staff identities and weekly limits, candidate shift occurrences with times, hourly staffing requirements, and explicit constraint and objective policies. The exact staffing conversion and remaining shift policies are pending; this proposal does not accept the unanswered interview questions on the candidate's behalf.

The result contains a proposed assignment plan and termination information. Canonical assignments reference staff and candidate shift identities. Solver variables, ORM entities, and vendor-specific result objects do not cross the interface. If an adapter reports a time limit or a proof of optimality, that information is distinct from the evaluator's business facts about coverage and utilization.

The interface contract includes bounded execution configured at composition time and explicit failure handling. Unexpected failures leave the stored roster unchanged. A time-limited adapter may return its best available valid plan, clearly marked as time-limited; the normal validator and evaluator still run before it can be accepted.

## Responsibilities

- **Scheduler module:** constructs the problem, calls the optimizer, validates its output, and evaluates the proposed plan. It performs no persistence.
- **Optimizer adapter:** selects assignments under the supplied constraints and objectives. It performs no HTTP, database, or file access.
- **Domain validator and evaluator:** define the authoritative meaning of a valid roster and its metrics. Manual editing uses these same rules and calculations without invoking the optimizer.
- **Application module:** loads and saves data and maps results to the HTTP response.
- **Application composition:** chooses the optimizer and injects it into the scheduler. No optimizer-selection UI or dynamic plugin loader is needed for the take-home.

Hard constraints must be encoded by each adapter as well as checked by the independent validator. Shared validation prevents invalid output from being saved; it does not automatically teach a new solver how to satisfy those constraints.

## Verification

Check the interface with small scheduling problems covering weekly limits, overlaps, insufficient capacity, fairness, and stable behavior where promised. Check that an intentionally invalid optimizer result is rejected without changing the stored roster, and that manual and generated versions of the same roster receive the same evaluation. Future adapters must satisfy the same business contract; they need not produce identical rosters or use identical search strategies.

## Limits of replacement

Replacing an algorithm for the same scheduling problem should only require a new adapter and its composition wiring. Changing the business problem—for example, introducing breaks, skills, or variable shift lengths—can require extending the problem model and every affected adapter. A common interface does not remove that work.

The first algorithm and all unanswered business-policy questions remain undecided. We will not implement a second production optimizer merely to demonstrate the interface.
