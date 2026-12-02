# Scheduler and optimizer

The scheduler uses a replaceable optimizer. OR-Tools CP-SAT is selected for the first implementation. This document records the confirmed product policies and proposes the interface and flow.

## Flow

1. The application loads the schedule's staff, demand, shift definitions, and agreed policy settings.
2. The scheduler constructs an immutable `SchedulingProblem` using plain Python domain values, without HTTP or database objects. Demand conversion happens here, outside the optimizer.
3. An injected optimizer proposes assignments for the whole week. It may move or replace any existing assignment, including one the manager made manually.
4. The shared domain validator checks every proposed assignment against the current problem. Invalid output is rejected before persistence; optimizer output is not trusted simply because it came from an algorithm.
5. The shared evaluator computes coverage shortages, assigned hours, utilization, and the required transaction/staff-hour summaries from the assignments and demand.
6. The manager previews the proposed roster and its coverage. Choosing Apply replaces the week's assignments with the reviewed proposal in one transaction. Dismissing the preview keeps the saved roster. The manager can edit the applied roster manually.

An unmet coverage target is a reported shortage, not permission to exceed a weekly maximum. A heuristic leaving uncovered demand does not prove that full coverage is impossible.

## Confirmed objective priority

Optimize objectives in this order, with each later objective preserving the earlier objective values:

1. Minimize the number of imported open hours with no assigned staff.
2. Minimize weighted shortage staff-hours, using the R&D report's weight of one plus twice the hourly transactions divided by the largest hourly transaction count. When every count is zero, use a weight of one.
3. Minimize excess staff-hours.
4. Improve fairness using each Staff Member's assigned hours divided by their weekly maximum.

The optimizer may add an 8-hour shift to cover one missing staff-hour even if the other seven staff-hours are excess. Weekly hour limits and overlap restrictions remain hard constraints.

## Demand target

Use the Schedule's saved transactions-per-staff-hour target, editable by the manager. Each imported hour requires at least one Staff Member, including imported hours with zero transactions. Required staffing is the larger of one and the ceiling of transactions divided by the saved target. Capacity-calibrated target suggestions and target-free optimization are deferred.

## Partial results

A valid proposal with shortages can be previewed and applied. A time-limited solve with a valid proposal can also be previewed and applied, with an explicit indication that optimality has not been proven. Show coverage shortages separately from solver termination information. A solve that produces no valid proposal reports the failure and preserves the saved roster.

## Optimizer interface

```python
class Optimizer(Protocol):
    def optimize(self, problem: SchedulingProblem) -> OptimizationResult: ...
```

The problem contains staff identities and weekly limits, candidate shift occurrences with times, hourly staffing requirements, transaction counts, and explicit constraint and objective policies. Demand conversion follows the confirmed saved-target policy above.

The result contains a proposed assignment plan and termination information. Canonical assignments reference staff and candidate shift identities. Solver variables, ORM entities, and vendor-specific result objects do not cross the interface. If an adapter reports a time limit or a proof of optimality, that information is distinct from the evaluator's business facts about coverage and utilization.

The interface contract includes explicit termination information and failure handling. This milestone has no fixed solve deadline or response-time SLA. Measure actual generation duration and show loading feedback while solving. Execution settings belong at application composition. If an execution limit is introduced after measurement, the adapter may return its best available valid plan, clearly marked as time-limited; the normal validator and evaluator still run before it can be accepted. Unexpected failures leave the stored roster unchanged.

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

OR-Tools CP-SAT is the first optimizer selected for implementation.
