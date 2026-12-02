# Shiftplan

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Store managers are the intended users. They build and revise a weekly staff roster, respond to staffing changes, and inspect whether demand is covered without exceeding individual working-hour limits.

The current delivery is a local take-home demo. The candidate must be able to demonstrate, explain, and modify it during a live technical interview. Real-store production readiness is not claimed.

## Product Purpose

Make weekly staff planning understandable: connect transaction demand, Assignments, coverage shortages, and each Staff Member's Utilization. A manager should see the consequences of an accepted edit immediately and receive a clear reason for a rejected edit.

Manual scheduling and CP-SAT automatic scheduling with preview and Apply are implemented. Submission preparation still includes completing the manager-task product research and the candidate's personal walkthrough and interview rehearsal.

## Positioning

Show concrete missing Staff-hours and per-person Utilization separately. Keep the transaction-to-staffing assumption visible and editable. Avoid an opaque aggregate schedule score or an unsupported demand-forecasting claim. This is the documented product approach, not a claim of market uniqueness.

## Operating Context

- A local React/TypeScript web app with a FastAPI/Python backend and SQLite persistence. Python owns CSV import, scheduling, domain validation, and summary calculations; see [ADR 0001](docs/adr/0001-python-backend.md).
- Start with `npm run dev` after the dependency setup in [README.md](README.md); the web app runs at `http://127.0.0.1:5173` and the API at port 8000. A built frontend can also be served by FastAPI.
- Managers create or switch independent Schedules, maintain Staff Members and Shift Definitions, import Hourly Demand, generate and review a weekly proposal, edit Assignments, inspect coverage and weekly insights, and export Assignments as CSV.
- The primary work surface is an employee-by-week roster. Demand and insights provide supporting views. Saved data survives refreshes and server restarts.
- Include sample data and clear startup instructions. The [walkthrough](docs/walkthrough.md) describes the manager journey and the explanations needed for the interview.

## Capabilities and Constraints

Follow the confirmed decisions in [docs/design.md](docs/design.md), the [ADRs](docs/adr/), and the implemented milestone documented in [README.md](README.md) and [acceptance evidence](docs/acceptance.md). Use [GLOSSARY.md](GLOSSARY.md) for canonical domain terms. This product record summarizes those sources; it does not settle their open policies.

### Implemented scheduling product

- A Schedule is a reusable Monday–Sunday template, not a dated calendar week. Staff Members, Hourly Demand, Shift Definitions, and Assignments belong to that Schedule and are not shared between Schedules.
- Weekly maximum hours and overlapping Assignments for the same Staff Member are hard constraints. Invalid edits preserve the previously saved data and explain the rejection.
- Coverage shortfalls remain editable warnings. Removing coverage is allowed; display the resulting shortage. Excess coverage in one hour does not cancel another hour's shortage.
- Current provisional defaults are whole-hour shifts within one day, half-open time intervals, multiple adjacent same-day Assignments, and an adjustable target of 20 transactions per Staff-hour. Both workflows use those interval rules and the saved staffing target. The README records the target rationale and service-calibration limit.
- Shift-time edits and lower weekly limits are currently rejected when they would invalidate existing Assignments. Changes to these inputs also require regeneration of an existing preview before Apply.
- Keep transactions, required staffing, assigned staffing, Staff-hours, and Utilization distinct. Label the overall transaction/Staff-hour ratio separately from the mean staffed-cell ratio. Show unavailable metrics when their inputs or denominators do not support a value; see README for formulas.
- Confirm destructive scope before removing a Schedule, Staff Member, or Shift Definition, or clearing a roster. Clearing Assignments preserves the Schedule's people, demand, and Shift Definitions.
- Authentication, hosted deployment, and employee availability are outside the initial scope. Breaks, skills, rest rules, and daily-hour limits are not modeled in the current milestone.

### Implemented automatic scheduling

- Auto-schedule creates a complete weekly proposal using the current team, limits, Shift Definitions, demand, and saved target. Existing manual Assignments can be replaced in the proposed week.
- Managers review Assignments, hourly gaps, Staff-hours, and per-person Utilization. Apply replaces the week's Assignments with the exact reviewed proposal. Cancel retains the saved roster. Manual editing is available after Apply.
- Objectives run in priority order. First minimize unstaffed open hours, then weighted shortage, excess staff-hours, Utilization range, and L1 deviation. Weekly limits and overlap restrictions are hard constraints.
- The scheduler constructs plain-domain inputs and calls a replaceable optimizer. CP-SAT owns solver-specific modeling. Shared validation and evaluation are authoritative. See [ADR 0002](docs/adr/0002-replaceable-optimizer.md) and [scheduler design](docs/scheduler-design.md).
- Apply checks proposal integrity and current inputs inside a write transaction. Stale, invalid, or superseded proposals cannot replace the saved roster.
- Proposals are ephemeral and require regeneration after backend restart. Applied Assignments persist in SQLite.
- The default solver has no fixed deadline. The preview reports solve time and proof status. Valid proposals with shortages or unproven optimality can be applied with their status visible.
- Capacity-calibrated target suggestions and target-free optimization remain deferred. Further product research and personal candidate rehearsal remain outstanding.

## Brand Commitments

The existing product name is Shiftplan, rendered as `shiftplan.` in the application. The existing favicon is [public/favicon.svg](public/favicon.svg). Product copy and demonstrations must distinguish current capabilities, sample data, provisional assumptions, and future work. No new visual direction was selected during initialization.

## Evidence on Hand

- [docs/acceptance.md](docs/acceptance.md) records the manual and automatic acceptance evidence, code revisions, test scope, and remaining research/rehearsal limits.
- The seeded roster is hand-authored: eight Staff Members, 36 Assignments, and 288 Staff-hours covering the supplied hourly targets. It is sample data, not optimizer output; see [README.md](README.md).
- [docs/product-research.md](docs/product-research.md) records documentation-based Deputy/Legion research. Hands-on vendor use and a completed manager-task study are not established.
- The candidate's personal rehearsal and interview readiness remain unverified. Do not invent customers, testimonials, measured operational gains, or production deployment evidence.

## Product Principles

1. Make coverage and workload consequences visible and explainable.
2. Enforce hard constraints consistently while letting managers work through visible coverage shortages.
3. Prioritize required capabilities, meaningful edge-case verification, and a demo the candidate can explain before optional enhancements.
4. Preserve a shared domain meaning across manual edits and automatic scheduling, independent of the optimizer.
5. Keep implemented behavior, provisional assumptions, research evidence, and open decisions explicit.

## Accessibility & Inclusion

Preserve the documented manual-product behaviors: labeled controls, keyboard-usable dialogs, focus restoration after edits, clear loading/saving/error feedback, retained input after failed edits, and contained scrolling for wide tables on narrow screens. The existing styles also support reduced motion. These are incumbent behaviors to preserve; no additional conformance certification or product-specific accessibility standard was established during init.
