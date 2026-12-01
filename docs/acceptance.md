# Manual-product acceptance evidence

Source: [Spec #1](https://github.com/huyhoangg/shiftplan/issues/1), checked on 1 December 2026 with final handoff review on 2 December. This report describes the manual milestone, not the complete take-home. Automatic scheduling is still required for the final assignment and remains deferred. The parent spec stays open.

## Evidence and limits

- The primary seam is the real HTTP application with isolated SQLite; focused Chromium checks exercise the user-visible workflows. Tests observe responses, persisted behavior, rendered controls, and downloaded CSV, rather than internal SQL or CSS classes.
- Existing behavior was retained where it passed acceptance. Real regressions were observed before fixing malformed weekday-header acceptance, false save-success feedback, and lost dialog focus after cancel/reassignment/removal.
- Fresh startup was separately checked by copying tracked source into a temporary directory, creating a new Python environment, installing locked Python dependencies, running npm ci and a production build, and serving the result from FastAPI. HTML, JS/CSS, health, seeded SQLite metrics (288 Staff-hours, 3,058 transactions, complete hourly-target coverage), and the sample download passed. The temporary directory/server were cleaned up.
- Automated manager scenarios cover creating a week, adding busy-Saturday cover, replacing an absent person, enforcing weekly limits, viewing metrics, exporting Unicode/quoted names, destructive-action cancellation, and an empty workspace.
- Tickets [#2](https://github.com/huyhoangg/shiftplan/issues/2), [#3](https://github.com/huyhoangg/shiftplan/issues/3), [#4](https://github.com/huyhoangg/shiftplan/issues/4), [#5](https://github.com/huyhoangg/shiftplan/issues/5), and [#6](https://github.com/huyhoangg/shiftplan/issues/6) received independent Standards and Spec reviews; their findings and resolutions are recorded on each issue. The final handoff received an independent Spec review with no material findings. Its Standards reviewer could not complete because workspace credits were exhausted, so the implementation agent performed that check with no material findings. This final Standards check is not independent. The review scope and limitation are recorded on [#7](https://github.com/huyhoangg/shiftplan/issues/7).
- Additional Deputy/Legion research is candidate-owned. Official documentation was consulted; hands-on use and a completed manager-task study in those products are not claimed. The candidate's personal walkthrough and interview readiness also remain unverified.
- The displayed throughput, same-day/whole-hour shifts, and allowance for adjacent same-day Assignments are documented provisional defaults. A manual coverage shortfall is not a proof of optimizer infeasibility.

## Reproduce the checks

Final integrated run: **47 Python tests passed**, **9 Chromium acceptance scenarios passed**, and the TypeScript/production frontend build passed. A separate fresh-dependency production startup check also passed. The only Python-suite warning was the TestClient compatibility deprecation noted below.

After the README dependency setup, run the Python suite, production build, and isolated browser suite. The browser runner manages its own server and database. See the README for exact commands. Prior parser/evaluator tests are retained; new acceptance checks use the agreed application/browser seams.

The Python dependency combination currently emits a Starlette TestClient deprecation warning about its httpx compatibility layer; test execution still succeeds. No dependency migration was added to these product tickets.

## Story coverage

Covered means the manual behavior has implementation and linked automated evidence or identified code/document inspection. Partly covered records a specific limitation. Deferred means the candidate explicitly retained that work for later. No story is silently accepted because code existed before the spec.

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
| 53 | manual validation and evaluation independent of an optimizer | Covered | [shared pure domain rules](../backend/domain.py), [ADR 0002](adr/0002-replaceable-optimizer.md), [scheduler proposal](scheduler-design.md); no optimizer implementation claimed |
| 54 | a working product I can explain and modify in a live CTO interview | Partly covered | [preparation walkthrough](walkthrough.md) and integrated browser journey provided; personal rehearsal, explanation, and live changes by the candidate have not been verified |

## Remaining work for the final submission

- Complete the candidate-owned Deputy/Legion manager-task research and personally rehearse the product/code walkthrough; update the AI-usage note with actual personal verification.
- Complete scheduler R&D, settle unresolved policies and the exact fairness objective, implement the first optimizer adapter and automatic-generation flow, and verify the full assignment before claiming it complete.
- Keep the real commit history. The initial product preceded the formal spec; subsequent tickets verified and refined it. The project was not retroactively rebuilt as if every original behavior were developed test-first.
