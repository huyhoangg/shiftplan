# Shiftplan

A local staff-scheduling product built with React, TypeScript, FastAPI, and SQLite. Manage a weekly roster, import transaction demand, and inspect coverage and workload as you edit.

The manual product is covered by [Spec #1](https://github.com/huyhoangg/shiftplan/issues/1). [Spec #8](https://github.com/huyhoangg/shiftplan/issues/8) adds CP-SAT automatic scheduling with preview and Apply. See the [acceptance evidence](docs/acceptance.md) and [demo walkthrough](docs/walkthrough.md). Additional product research and candidate interview rehearsal remain part of submission preparation.

## Run locally

Requires Python 3.10+ and Node.js 22.12+ (Node 24 recommended).

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.lock.txt
npm ci
npm run dev
```

Open **http://127.0.0.1:5173**. The command starts Vite on port 5173 and FastAPI on port 8000. Press Ctrl+C to stop both. The API reference is at http://127.0.0.1:8000/docs.

For a single-server production preview:

```sh
npm run build
.venv/bin/python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000. Start the Python server after building so it picks up the static frontend.

On first start, the app creates `data/shiftplan.db` with eight people, morning/evening shifts, the supplied transaction report, and a **hand-authored** 36-assignment demo roster. It has 288 staff-hours and meets every imported hourly staffing target. This fixture is not output from an optimizer. Changes survive refreshes and server restarts; deleting the demo does not cause it to reappear. Use `SHIFTPLAN_DB=/absolute/path/demo.db` to select another database.

## Product workflows

- Create, rename, switch, and delete independent schedules.
- Add, edit, and remove staff with their weekly hour limits.
- Add and edit shift definitions, including their hours and display colors.
- Assign a shift from an empty roster cell, or click an existing assignment to change its person, day, or shift, or remove it.
- Upload a CSV, load the supplied sample, adjust the staffing target, and inspect hourly demand and coverage.
- Review per-person utilization, daily totals, weekly totals, and the two distinct transaction/staff-hour ratios.
- Generate a complete weekly proposal with **Auto-schedule**, review its coverage and workload, then choose **Apply proposal** or **Cancel**.
- Export assignments as a CSV.

Roster changes are saved by the backend. Removing a person or shift removes its associated assignments, with confirmation. Clearing a roster preserves people, demand, and shift definitions. Schedules do not share those records.

## Current business rules and assumptions

- A schedule is a reusable Monday–Sunday template, not a dated calendar week. CSV dates are ignored; weekday labels determine order.
- Shifts begin and end on whole hours within the same day, using half-open intervals: `[07:00, 15:00)` and `[15:00, 23:00)` are adjacent and do not overlap.
- Multiple non-overlapping shifts in one day are allowed. A daily limit, rest rules, breaks, availability, and skills are not modeled in this milestone.
- Weekly maximum hours and overlapping assignments are hard constraints. Manual assignment changes, shift-time edits, and lower weekly limits are rejected if they would invalidate the current roster. Rejections leave the previous data intact.
- Demand shortfalls are warnings. Removing coverage or raising staffing requirements is allowed and immediately changes the displayed shortfall.
- The default staffing target is **20 transactions per staff-hour**, adjustable per Schedule. Each imported hour requires `max(1, ceil(transactions / target))` staff. Manual evaluation and CP-SAT use the same saved value. The manager explicitly controls target changes.
- Imported rows define open hours and must be consecutive. The importer accepts UTF-8 with/without BOM, the supplied date-range preamble, weekday ordering variations, and whole-hour labels such as `7am` and `07:00`. Every hour must have all seven non-negative integer transaction counts. Invalid input does not replace existing demand.
- Work outside imported open hours still counts toward weekly limits and staff-hours. For reporting, transactions and required staffing outside those hours are zero. Without any imported demand, transaction ratios and coverage are displayed as unavailable.

The default 20 is a round starting assumption for demonstrating demand-based staffing. In the supplied CSV, the median hour has 27 transactions and therefore needs two people, while the peak of 64 needs four. Quiet open hours retain a minimum of one. This makes demand differences visible with a small team and leaves the target easy to explain and adjust. The CSV contains no measured service times, so store-specific validation against service expectations remains necessary. Keeping the target independent of the current team also lets managers compare shortages consistently as capacity changes.

Coverage is `sum(min(assigned, required)) / sum(required)` across day/hour cells. Its shortfall is measured in missing staff-hours; extra coverage at one hour does not cancel a shortage at another.

The **overall ratio** is total imported transactions divided by total scheduled staff-hours. The **mean hourly ratio** is the unweighted arithmetic mean of `transactions / assigned staff` over staffed day/hour cells. Unstaffed cells are excluded from that mean, and zero denominators yield no ratio. Utilization is assigned hours divided by the person's weekly maximum.

## Code layout and automatic scheduling

```text
src/                  React product screens and HTTP client
backend/app.py        HTTP routes and transaction orchestration
backend/db.py         SQLite persistence and demo fixture
backend/domain.py     Pure shared roster validation and evaluation
backend/scheduler.py  Immutable scheduling problem, optimizer interface, validation
backend/cp_sat.py     OR-Tools CP-SAT adapter
backend/csv_import.py CSV normalization and diagnostics
tests/                Domain, import, and API integration checks
docs/                 Design discussion, ADRs, and product research
```

The scheduler builds immutable plain Python inputs from the saved target and calls an injected optimizer. CP-SAT selects whole shifts while respecting weekly limits and overlaps. Shared validation checks every proposal, and the existing evaluator calculates all preview and saved-roster summaries. See [scheduler design](docs/scheduler-design.md).

The objective order is lexicographic: minimize unstaffed open hours, weighted shortage, excess staff-hours, utilization range, then utilization L1 deviation. A higher-priority result is fixed before optimizing the next objective. Peak weights use exact integer scaling of `1 + 2 × transactions / peak`. Fairness uses utilization rounded to 0.0001, including fractional weekly maxima and excluding zero-limit staff. Entire shift durations count, including hours outside imported demand. Existing manual assignments can be replaced during generation.

Generation leaves the saved roster intact. Apply saves the exact reviewed assignments atomically after checking the original snapshot and validating the roster again. Any intervening changes require a new proposal. The backend holds one ephemeral preview per Schedule, so generating again replaces the previous preview and restarting the backend requires regeneration. Saved assignments persist normally.

There is no default solver time limit or response-time guarantee. The preview shows actual solve time and whether all five objectives were proven optimal. A valid proposal with shortages or unproven optimality can be applied. Optional execution limits belong to adapter composition and retain the best valid incumbent. Missing prerequisites and solver failures produce actionable errors.

For a demo, load the sample demand, add staff and weekly limits, and click **Auto-schedule**. Review the proposed week and select a weekday in **Hourly coverage**. Choose **Cancel** to keep the existing roster or **Apply proposal** to replace it, then adjust individual assignments normally.

## Research: Deputy and Legion

[Deputy's scheduling walkthrough](https://help.deputy.com/hc/en-au/articles/5824879633551-Try-a-Smart-Scheduling-exercise-with-our-sample-data) separates staffing requirements derived from demand, creation of shifts, and assignment of eligible people. Its [schedule overview](https://help.deputy.com/hc/en-au/articles/4688713423759-Schedule-overview) includes employee views and per-person totals. We adopt the employee-by-week roster, visible working-hour totals, and a separate demand view. The scheduler keeps demand conversion separate from selecting Assignments.

[Legion's labor optimization page](https://legion.co/products/labor-optimization/) also distinguishes labor planning from schedule generation. Its [automated scheduling datasheet](https://legion.co/resources/datasheets/automated-scheduling-datasheet/pdf/legion-automated-scheduling-datasheet-3/) describes edit warnings and schedule-quality dimensions such as coverage and compliance. We adopt immediate feedback on the consequences of manual changes and expose coverage and workload as separate measurements.

Our deliberate difference is to show concrete missing staff-hours and weekly utilization rather than introduce an opaque aggregate schedule score. We use an editable transaction-to-staffing assumption rather than claim demand forecasting. Vendor documentation establishes the described features, not the vendors' exact algorithms or independent performance guarantees. The current palette, typography, and detailed layout were independently designed. Direct use of those products and a completed manager-task walkthrough in them have not been established; the candidate will add that research separately. See [research notes](docs/product-research.md).

## Validation

```sh
.venv/bin/python -m pytest -q
npm run build
```

The tests cover CSV normalization, ratios, manual editing, persistence, and CP-SAT generation. Scheduler checks include objective priority, normalized fairness, supported shift shapes, invalid optimizer output, stale or superseded previews, exact application, and manual edits after Apply. See [acceptance evidence](docs/acceptance.md) for the latest results and their scope.

For the acceptance browser suite:

```sh
npx playwright install chromium
npm run test:browser
```

The acceptance runner starts and stops its own application on ports 5174/8002 with a fresh SQLite database under ignored `artifacts/`. It refuses to reuse an existing server. Its empty-workspace test clears only that owned test database. Failure screenshots/traces are saved under ignored `test-results/`.

The original smoke script remains available as `npm run test:e2e` against an already-running development server. It creates and deletes its own test Schedule. Prefer `npm run test:browser` for isolated acceptance checks.

## AI assistance

AI assistance produced the initial manual product before the formal spec, then helped synthesize the spec/tickets and verify the existing implementation. Agent verification used real SQLite HTTP tests, Chromium workflows, a production build, and independent Standards/Spec reviews; review findings led to regression tests and fixes for malformed CSV weekdays, keyboard focus, superseded previews, and solver incumbent retention. The candidate chose Python, selected CP-SAT after a separate R&D pass, chose full-week replacement after preview, and retained ownership of additional Deputy/Legion research. AI implemented the scheduler integration and checked it through API/SQLite and browser workflows. Personal code review and interview rehearsal by the candidate are not claimed here; this note should be updated after those activities.
