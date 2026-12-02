# Product and code walkthrough

This walkthrough covers manual scheduling and CP-SAT generation under Specs #1 and #8. Automated checks cover the main journeys. The candidate's personal rehearsal and additional Deputy/Legion manager-task research remain to be recorded.

## Start and orient

Follow the [README setup](../README.md#run-locally), run `npm run dev`, and open http://127.0.0.1:5173. The command starts both Vite and FastAPI. SQLite runs inside Python and saves data in `data/shiftplan.db` by default.

A fresh database contains eight Staff Members, the two default Shift Definitions, the sample demand, and a hand-authored roster with 36 Assignments and 288 Staff-hours. Identify that fixture as sample data. For the steps below, create separate demo Schedules so experiments are easy to distinguish.

## Generate, review, and apply a week

1. Create a Schedule named Auto demo. Inspect its default 07:00–15:00 and 15:00–23:00 Shift Definitions.
2. Add eight Staff Members with 40h weekly limits. In Demand & coverage, load the supplied sample report. It contains 112 weekday/hour cells and 3,058 transactions.
3. Show the target of 20 transactions per Staff-hour. At that target, an hour with 45 transactions requires three people. Explain the [default-target rationale](../README.md#current-business-rules-and-assumptions).
4. Return to Weekly schedule and choose **Auto-schedule**. Explain that the proposal may redistribute all Assignments, including manual ones. The saved roster is retained during generation and review.
5. Inspect **Proposal roster**, weekly coverage and Staff-hours, and each person's hours, limit, and Utilization. Select Saturday in **Hourly coverage** to inspect transactions, required staff, scheduled staff, and gaps.
6. Explain the result status. Optimal means all five configured objective stages were proven with the documented numeric precision. A valid feasible result can be used with its remaining shortages and unproven optimality visible. The default adapter runs without a fixed deadline.
7. Choose **Cancel** and verify that the saved roster is retained. Generate again, then choose **Apply proposal**. The exact reviewed Assignments are saved together. Refresh to show that the applied roster persists.
8. Edit one applied Assignment to replace a Staff Member. Show the immediate hours and coverage update, then export the roster as CSV.

The sample with eight 40h limits can cover all targets under the default shifts; API checks verify zero shortage. Equivalent optimal rosters may assign different people or days. The walkthrough requires valid hours and consistent metrics rather than a specific name-to-shift arrangement.

## Show insufficient capacity and a stale preview

1. Create a separate Schedule with An limited to 8h and Binh limited to 16h. Load the sample demand and generate a proposal. Show remaining shortage and the per-person limits. Apply is available for the valid proposal.
2. Explain that weekly maxima and overlap restrictions are hard constraints. The optimizer cannot exceed them to eliminate a shortage. Spare hours may remain unused when the configured shift lengths prevent a useful Assignment.
3. To demonstrate stale-data protection, generate a preview in one browser tab. In another tab, select the same Schedule and change its target or an Assignment. Try **Apply proposal** in the first tab. The application explains that the Schedule changed and requires regeneration.
4. Use **Try again**, review a fresh proposal, and apply it. Restarting the backend also requires regeneration of a preview. Applied Assignments persist across that restart.

Optional execution limits can be configured when composing the adapter. A result stopped by such a limit identifies that reason and may still be applied when it contains a valid proposal. Time expiry by itself establishes no proof of infeasibility.

## Adjust cover manually

1. On a separate manual-demo Schedule, add An with an 8h weekly limit and Binh with a 16h limit, then load the sample demand.
2. Assign An to Saturday morning. Attempt another 8h Assignment for An on Monday and show the weekly-limit rejection. Cancel the failed edit and retain Saturday's Assignment.
3. Treat An as absent. Open Saturday's Assignment and replace An with Binh. Coverage is preserved while the hours move between Staff Members.
4. Open Weekly insights, select Saturday, and inspect transactions, Staff-hours, and ratios. Remove an Assignment and show the resulting shortage.
5. Edit a Shift Definition and show hours updating. A change that creates an overlap or exceeds a weekly limit is rejected. Cancel a clear/delete confirmation to demonstrate its scope before any deliberate deletion.

## Explain the numbers and priorities

The overall transaction ratio divides weekly transactions by weekly Staff-hours. The mean hourly ratio gives equal weight to each staffed weekday/hour cell. A checked test example has 90 transactions over 3 Staff-hours, giving an overall ratio of 30 and a mean hourly ratio of 12.5. Both are shown separately. Zero denominators display an unavailable value.

The optimizer first minimizes completely unstaffed open hours, then shortage weighted by transaction demand, excess Staff-hours, the range of Utilization, and L1 deviation from mean Utilization. Each later stage preserves earlier objective values. A whole 8h shift can be useful for covering one missing staff-hour even when its other seven hours are excess.

Utilization divides assigned hours by weekly maximum, so 16/20 and 32/40 are equal. The adapter represents Utilization to 0.0001 precision. Zero-limit Staff Members receive no Assignments and are excluded from fairness divisions. A maximum is a ceiling on work, so useful staffing can leave capacity unused.

## Explain the code

- The HTTP application loads a consistent snapshot, requests a proposal, and later checks that snapshot when applying. The write transaction covers validation and replacement. Solving happens outside the write transaction.
- The scheduler constructs an immutable plain-Python problem and calls an injected optimizer. It validates and evaluates the output using the same domain rules as manual edits.
- The CP-SAT adapter creates the assignment variables, encodes weekly limits and overlap constraints, and solves the five objectives in order. It returns canonical references and termination information.
- SQLite stores the Schedule and its owned records. Previews are held temporarily in the backend, with a generation identity that prevents an older solve from replacing a newer preview.
- React displays the backend's proposal and summaries, manages loading/errors, and sends the server-issued proposal identity for Apply.
- HTTP tests use real isolated SQLite. Focused Chromium tests cover preview, cancellation, application, stale-data recovery, keyboard/mobile operation, and manual workflows. See [acceptance evidence](acceptance.md) for scope and limits.

## Be ready to discuss small changes

- Change the target and explain how that affects required staffing, the current roster's shortage, and a preview's freshness.
- Lower a weekly maximum and explain validation against saved Assignments.
- Explain half-open intervals and why 07:00–15:00 and 15:00–23:00 can be assigned to the same person when their weekly limit permits it. Daily-hour limits, rest, breaks, and availability are outside the current model.
- Explain how replacing the optimizer preserves the interface, validator, evaluator, API, and persistence semantics. Adding new business constraints can require changing the problem and every adapter.
- Describe the remaining Deputy/Legion research, the AI work actually verified, and the candidate's own reasoning and code changes.
