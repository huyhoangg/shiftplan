# Product acceptance evidence

Sources are [manual Spec #1](https://github.com/huyhoangg/shiftplan/issues/1) and [CP-SAT Spec #8](https://github.com/huyhoangg/shiftplan/issues/8). The manual milestone was checked on 1 December 2026 and the automatic scheduling integration was checked on 2 December at code commit `23c9917`. Both workflows are implemented. Remaining submission work concerns product-research evidence, personal rehearsal, and publishing the intended UI revision. Parent specs stay open under the tracker convention.

## Evidence and limits

- The primary seam is the real HTTP application with isolated SQLite; focused Chromium checks exercise the user-visible workflows. Tests observe responses, persisted behavior, rendered controls, and downloaded CSV, rather than internal SQL or CSS classes.
- Existing behavior was retained where it passed acceptance. Real regressions were observed before fixing malformed weekday-header acceptance, false save-success feedback, and lost dialog focus after cancel/reassignment/removal.
- The earlier manual milestone received a fresh-dependency startup check by copying tracked source into a temporary directory, creating a new Python environment, installing locked Python dependencies, running npm ci and a production build, and serving the result from FastAPI. HTML, JS/CSS, health, seeded SQLite metrics (288 Staff-hours, 3,058 transactions, complete hourly-target coverage), and the sample download passed. The temporary directory/server were cleaned up.
- Automated manager scenarios cover creating a week, generating a CP-SAT preview, cancellation, exact application, stale-preview recovery, manual cover changes, metrics, export, destructive-action cancellation, and an empty workspace.
- Tickets [#2](https://github.com/huyhoangg/shiftplan/issues/2), [#3](https://github.com/huyhoangg/shiftplan/issues/3), [#4](https://github.com/huyhoangg/shiftplan/issues/4), [#5](https://github.com/huyhoangg/shiftplan/issues/5), and [#6](https://github.com/huyhoangg/shiftplan/issues/6) received independent Standards and Spec reviews; their findings and resolutions are recorded on each issue. The final handoff received an independent Spec review with no material findings. Its Standards reviewer could not complete because workspace credits were exhausted, so the implementation agent performed that check with no material findings. This final Standards check is not independent. The review scope and limitation are recorded on [#7](https://github.com/huyhoangg/shiftplan/issues/7).
- Additional Deputy/Legion research is candidate-owned. Official documentation was consulted; hands-on use and a completed manager-task study in those products are not claimed. The candidate's personal walkthrough and interview readiness also remain unverified.
- Independent Standards and Spec reviews of the CP-SAT commits found a superseded-preview race and an incumbent-retention risk. The race was reproduced with a regression test; both were addressed in `23c9917`, and the reviewers reported no remaining actionable finding.
- The current adapter uses the saved manager-editable target, same-day whole-hour shifts, and allows adjacent same-day Assignments. A coverage shortfall and solver proof status are reported separately.
- The fresh-dependency check above predates the OR-Tools integration. The latest check used the existing development environment and locked dependencies; it does not establish a new clean-install verification for CP-SAT.

## Reproduce the checks

Latest integrated workspace run on 2 December 2026 passed **80 Python tests**, **15 Chromium acceptance scenarios**, and the TypeScript/production frontend build. The browser total includes 13 scenarios tracked at `23c9917` and two local UI-polish scenarios. Existing local UI edits were also present during that run. Those additional UI changes and two scenarios remain outside the published code revision; the counts describe the checked workspace. The historical manual milestone had 47 Python tests and nine browser scenarios. The only Python-suite warning was the TestClient compatibility deprecation noted below.

After the README dependency setup, run the Python suite, production build, and isolated browser suite. The browser runner manages its own server and database. See the README for exact commands. Prior parser/evaluator tests are retained; new acceptance checks use the agreed application/browser seams.

The Python dependency combination currently emits a Starlette TestClient deprecation warning about its httpx compatibility layer; test execution still succeeds. No dependency migration was added to these product tickets.

## Manual Spec #1 story coverage

Covered means the behavior has implementation and linked automated evidence or identified code/document inspection. Partly covered records a specific limitation. Deferred means the candidate explicitly retained that work for later. No story is silently accepted because code existed before the spec.

| Story | Manager/reviewer capability | Status | Evidence or remaining work |
| --- | --- | --- | --- |
| 1 | to create a named Schedule | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 2 | the Schedule organized Monday through Sunday by clock hour | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 3 | to switch between independent Schedules | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 4 | to rename a Schedule | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 5 | to delete a Schedule after confirming the consequences | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 6 | to add a Staff Member with a name and maximum weekly hours | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 7 | to edit a Staff Member's name and weekly maximum | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 8 | to see assigned hours beside each Staff Member's weekly maximum | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 9 | an explanation when lowering a weekly maximum would invalidate existing Assignments | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 10 | to remove a Staff Member with confirmation that their Assignments will also be removed | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 11 | to upload the supplied weekly transaction-report format | Covered | [demand HTTP](../tests/test_demand_workflow.py), [demand browser](../browser-tests/demand.spec.ts) |
| 12 | weekday headers to determine the imported column order | Covered | [demand HTTP](../tests/test_demand_workflow.py), [demand browser](../browser-tests/demand.spec.ts) |
| 13 | reasonable date-label and whole-hour formatting variations accepted | Covered | [demand HTTP](../tests/test_demand_workflow.py), [demand browser](../browser-tests/demand.spec.ts) |
| 14 | actionable errors for malformed transaction data | Covered | [demand HTTP](../tests/test_demand_workflow.py), [demand browser](../browser-tests/demand.spec.ts) |
| 15 | a supplied sample report available in the product | Covered | [demand HTTP](../tests/test_demand_workflow.py), [demand browser](../browser-tests/demand.spec.ts) |
| 16 | to inspect transactions by weekday and hour | Covered | [demand HTTP](../tests/test_demand_workflow.py), [demand browser](../browser-tests/demand.spec.ts) |
| 17 | to see the transaction-to-staffing assumption and adjust its value | Covered | [demand HTTP](../tests/test_demand_workflow.py), [demand browser](../browser-tests/demand.spec.ts) |
| 18 | changes to Hourly Demand or staffing targets to preserve my Assignments and update coverage warnings | Covered | [demand HTTP](../tests/test_demand_workflow.py), [demand browser](../browser-tests/demand.spec.ts) |
| 19 | default Shift Definitions for 07:00–15:00 and 15:00–23:00 | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 20 | to add a Shift Definition by its start and end time | Covered | [shift HTTP](../tests/test_shift_changes.py), [shift browser](../browser-tests/shifts.spec.ts) |
| 21 | to edit a Shift Definition and see affected Assignments and summaries update | Covered | [shift HTTP](../tests/test_shift_changes.py), [shift browser](../browser-tests/shifts.spec.ts) |
| 22 | a shift-time change that would create overlaps or exceed weekly limits to be rejected with a clear explanation | Covered | [shift HTTP](../tests/test_shift_changes.py), [shift browser](../browser-tests/shifts.spec.ts) |
| 23 | to remove a Shift Definition after seeing that its Assignments will also be removed | Covered | [shift HTTP](../tests/test_shift_changes.py), [shift browser](../browser-tests/shifts.spec.ts) |
| 24 | a readable weekly roster showing each Assignment's weekday, Shift Definition, times, and Staff Member | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 25 | to start assigning a shift from the relevant person/day cell | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 26 | to open an existing Assignment directly from the roster | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 27 | to change an Assignment's Staff Member | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 28 | to change an Assignment's weekday or Shift Definition | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 29 | to remove an Assignment and immediately see the resulting coverage | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 30 | Assignments that exceed weekly limits or overlap another Assignment for the same Staff Member to be rejected with reasons | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 31 | an unsuccessful Assignment change to leave the previous Assignment intact | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 32 | coverage shortages to remain editable warnings | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 33 | hourly staffing requirements, actual assigned staff, and gaps visible | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 34 | a day/hour summary showing transactions, scheduled Staff-hours, and transactions per Staff-hour | Covered | [metrics HTTP](../tests/test_summary_metrics.py), [metrics browser](../browser-tests/metrics.spec.ts) |
| 35 | daily transaction and Staff-hour totals | Covered | [metrics HTTP](../tests/test_summary_metrics.py), [metrics browser](../browser-tests/metrics.spec.ts) |
| 36 | weekly transaction and Staff-hour totals | Covered | [metrics HTTP](../tests/test_summary_metrics.py), [metrics browser](../browser-tests/metrics.spec.ts) |
| 37 | both the overall transactions-per-Staff-hour ratio and the mean staffed-cell ratio displayed with clear labels | Covered | [metrics HTTP](../tests/test_summary_metrics.py), [metrics browser](../browser-tests/metrics.spec.ts) |
| 38 | ratios with zero denominators shown as unavailable | Covered | [metrics HTTP](../tests/test_summary_metrics.py), [metrics browser](../browser-tests/metrics.spec.ts) |
| 39 | per-person Utilization visible | Covered | [metrics HTTP](../tests/test_summary_metrics.py), [metrics browser](../browser-tests/metrics.spec.ts) |
| 40 | totals and warnings to reflect accepted edits without a manual page reload | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 41 | saved changes to survive refreshes and application restarts | Covered | [lifecycle HTTP](../tests/test_schedule_lifecycle.py), [lifecycle browser](../browser-tests/lifecycle.spec.ts) |
| 42 | empty, loading, error, and successful-save states explained | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 43 | the roster usable on a narrower screen, with scrolling contained within wide tables | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 44 | labeled controls and keyboard-usable dialogs | Covered | [roster HTTP](../tests/test_roster_edits.py), [roster browser](../browser-tests/roster.spec.ts), [product regressions](../tests/test_product.py) |
| 45 | to clear the roster while retaining the team, demand, and Shift Definitions | Covered | [shift HTTP](../tests/test_shift_changes.py), [shift browser](../browser-tests/shifts.spec.ts) |
| 46 | to export Assignments as CSV | Covered | [handoff browser](../browser-tests/handoff.spec.ts), [README](../README.md), [walkthrough](walkthrough.md) |
| 47 | a clearly identified seeded example | Covered | [seed validity/reseed regression](../tests/test_product.py), fresh production startup, [README](../README.md) |
| 48 | documented local startup instructions and sample data | Covered | [handoff browser](../browser-tests/handoff.spec.ts), [README](../README.md), [walkthrough](walkthrough.md) |
| 49 | the candidate's assumptions and limitations stated honestly | Covered | [handoff browser](../browser-tests/handoff.spec.ts), [README](../README.md), [walkthrough](walkthrough.md) |
| 50 | product research tied to realistic manager tasks in Deputy and Legion | Deferred | [research notes](product-research.md): official documentation exists; manager-task product study is deferred to the candidate |
| 51 | at least one deliberate difference from the researched products explained | Partly covered | [research note in README](../README.md#research-deputy-and-legion): adopted ideas and deliberate difference recorded; fuller task-based evidence remains deferred |
| 52 | a short AI-usage note distinguishing delegated work, verification, and overridden suggestions | Covered | [handoff browser](../browser-tests/handoff.spec.ts), [README](../README.md), [walkthrough](walkthrough.md) |
| 53 | manual validation and evaluation independent of an optimizer | Covered | [shared pure domain rules](../backend/domain.py), [ADR 0002](adr/0002-replaceable-optimizer.md), [implemented scheduler](scheduler-design.md) and [CP-SAT HTTP checks](../tests/test_auto_schedule.py) |
| 54 | a working product I can explain and modify in a live CTO interview | Partly covered | [preparation walkthrough](walkthrough.md) and integrated browser journey provided; personal rehearsal, explanation, and live changes by the candidate have not been verified |

## Automatic Spec #8 story coverage

The following groups account for all 38 stories. Evidence combines application tests, browser journeys, and review of the implementation. It establishes the implemented behavior within the model; the testing limits below identify cases without dedicated fault-injection coverage.

| Stories | Capability | Evidence |
| --- | --- | --- |
| 1–5 | Generate a complete week from current team, limits, shifts, demand, and saved target | [CP-SAT HTTP checks](../tests/test_auto_schedule.py), including real sample generation and replacement of a manual choice |
| 6–10 | Review the replacement scope, assignments, coverage, shortages, hours, and Utilization | [Auto-schedule browser checks](../browser-tests/auto-schedule.spec.ts), shared evaluator |
| 11–14 | Enforce caps and overlaps; allow adjacent and mixed-duration shifts | [Shift-shape and cap checks](../tests/test_auto_schedule.py), independent validation |
| 15–18 | Prioritize unstaffed hours, weighted shortage, then excess staffing | [Scarce-capacity checks](../tests/test_auto_schedule.py), review of lexicographic model constraints |
| 19–20 | Normalize fairness and handle fractional/zero limits | [Fairness checks](../tests/test_auto_schedule.py), including independent enumeration of small workloads |
| 21–26 | Handle shortages, feasible partial results, missing inputs, errors, and loading | [Adapter-boundary failure checks](../tests/test_auto_schedule.py), [browser status check](../browser-tests/auto-schedule.spec.ts) |
| 27–28 | Cancel or apply the exact reviewed proposal | [HTTP checks](../tests/test_auto_schedule.py), [browser cancellation/application](../browser-tests/auto-schedule.spec.ts) |
| 29–30 | Reject stale, tampered, or superseded previews and preserve saved work | [HTTP changes-during-solve and delayed-generation checks](../tests/test_auto_schedule.py), [browser stale-preview recovery](../browser-tests/auto-schedule.spec.ts) |
| 31–33 | Persist applied data, retain manual editing, isolate Schedules | [HTTP persistence and isolation checks](../tests/test_auto_schedule.py), [browser reload and edit](../browser-tests/auto-schedule.spec.ts) |
| 34 | Support keyboard and narrow-screen preview controls | [Mobile/keyboard browser checks](../browser-tests/auto-schedule.spec.ts), [manual focus regression](../browser-tests/roster.spec.ts) |
| 35–38 | Use real sample demand, replaceable adapter, authoritative validation, and honest proof status | [HTTP checks](../tests/test_auto_schedule.py), [scheduler contract](scheduler-design.md), [ADR 0002](adr/0002-replaceable-optimizer.md) |

The real solver checks the sample's 112 demand cells, 3,058 transactions, zero shortage with eight 40h Staff Members, weekly limits, and independent evaluation. Partial results and malformed output use a fake optimizer at the agreed adapter boundary to make outcomes repeatable. The browser time-limit example changes the response status to exercise the presentation and Apply controls; it establishes UI handling rather than a real timed solve.

Dedicated database write-failure injection, deletion during a running solve, and a deterministic real-CP-SAT mid-stage timeout were not separately exercised. Rollback, missing-Schedule behavior, and best-incumbent retention were inspected during review. The R&D report's 16-case benchmark tables have not been reproduced as application benchmarks.

## Assignment coverage

| Assignment section | Current evidence and remaining work |
| --- | --- |
| 2.1–2.4 and 3 | Schedule/team/shift CRUD and supplied CSV normalization are implemented and checked. |
| 2.5 and 4 | Demand-aware CP-SAT generation, hard weekly limits, normalized fairness, preview and manual correction are implemented. Target rationale is in the [README](../README.md#current-business-rules-and-assumptions). |
| 2.6 | Hourly/daily/weekly totals and both transaction ratios are checked with hand-worked examples. |
| 2.7 | Direct editing, feedback, keyboard controls, and contained mobile scrolling have browser coverage. Candidate task walkthrough remains to be recorded. |
| 2.8 | Vendor documentation, adopted concepts, and a deliberate difference are recorded. Candidate-owned manager-task research remains incomplete. |
| 5–7 | Local startup, source history, README, AI-usage note, tests, and review evidence exist. The intended final UI revision must still be committed/published and the candidate must rehearse the explanation. |
| 8 | Manual adjustment, coverage visibility, and CSV export are implemented. Availability, roles/skills, and drag-and-drop remain optional deferred features. |

## Remaining work for the final submission

- Complete the candidate-owned Deputy/Legion manager-task research and personally rehearse the product/code walkthrough; update the AI-usage note with actual personal verification.
- Publish the intended local UI revision and its browser checks, then record acceptance against that final revision. Keep the distinction between workspace results and published-source results explicit.
- Repeat the documented clean dependency setup for the final submission revision, including OR-Tools, and record the outcome. The previous fresh-install evidence belongs to the manual milestone.
- Keep the real commit history. The initial product preceded the formal spec; subsequent tickets verified and refined it. The project was not retroactively rebuilt as if every original behavior were developed test-first.
