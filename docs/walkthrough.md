# Manual-product walkthrough

This prepares the candidate to demonstrate the manual milestone. The full assignment still needs automatic scheduling and further candidate-owned research. The steps below are also exercised by browser acceptance checks; they do not establish that the candidate has personally rehearsed them.

## Start and orient

Follow the README setup, run `npm run dev`, and open the local app. On a new database the demo has eight Staff Members, 36 hand-authored Assignments, 288 Staff-hours, 3,058 transactions, and 100% hourly-target coverage. Say explicitly that this roster is sample data, not optimizer output.

## Manager journey

1. Create a new named Schedule. Show its default 07:00–15:00 and 15:00–23:00 Shift Definitions and empty team.
2. Add An with an 8h weekly limit and Binh with a 16h limit. Explain that a maximum is not a promised number of hours.
3. In Demand & coverage, load the sample report or upload the supplied CSV. Show weekday mapping and the provisional throughput assumption of 20 transactions per Staff-hour. Raising or lowering this target changes staffing requirements, not Assignments.
4. On the roster, assign An to Saturday morning. The roster now has 8h of work and updated coverage gaps. Attempt an additional 8h Assignment for An on Monday: it is rejected with the weekly-limit reason. Cancel without losing Saturday's Assignment.
5. Treat An as absent: edit Saturday's Assignment and select Binh. The coverage stays the same while work moves from An to Binh. Keyboard focus follows the resulting Assignment.
6. Open Weekly insights, select Saturday, and inspect hourly transactions, required/assigned staff, and ratios. A full shift may over-cover quieter hours while matching the peak requirement; extra staff in one hour does not erase another hour's shortage.
7. Export the current roster as CSV. Names containing Unicode, commas, or quotes remain intact.
8. Optional: shorten a Shift Definition and observe updated hours. An edit causing an overlap or weekly-cap breach is rejected atomically. Try canceling a clear/delete confirmation before confirming it to explain the destructive scope.

## Explain the numbers

An hour with 45 transactions at a target of 20 requires three people. Hourly Staff-hours equal the number of people working that clock hour. The overall ratio divides all transactions by all scheduled Staff-hours; the mean hourly ratio averages staffed cells equally and excludes unstaffed cells. A checked example has 90 transactions and 3 Staff-hours: overall 30, mean 12.5. These values can differ without being an error.

Utilization compares assigned hours with the person's weekly maximum, so 16/20 and 32/40 represent the same proportion. No automatic fairness objective is implemented yet.

## Explain the code

- **HTTP/application orchestration:** routes load the Schedule, validate a proposed change, write it, and return the updated Schedule plus summaries. A write transaction is acquired before validation, preventing concurrent edits from both relying on the same old weekly total.
- **Domain rules:** pure Python validation checks Schedule references, weekly maxima, and overlapping intervals. Pure evaluation computes hours, coverage, ratios, and Utilization. Both are independent of SQLite, HTTP, and an optimizer.
- **Persistence:** SQLite owns separate records per Schedule with dependent Assignments removed on Staff Member/Shift Definition deletion. Clearing only the roster preserves its inputs. Refresh/restart persistence is verified through the application interface.
- **UI:** React displays the authoritative backend result. It handles loading/saving/failure/retry, preserves failed-edit input, and restores keyboard context after dialogs.
- **Tests:** the main seam is HTTP with real isolated SQLite; targeted Chromium tests check the manager interactions, accessibility, live feedback, and CSV export. The acceptance runner uses its own ports/database.
- **Optimizer follow-up:** the agreed design reserves a plain-domain problem/result interface. A future adapter will propose Assignments; shared validation/evaluation will still decide validity and business metrics before persistence. The proposed interface is not implemented. New business constraints can require adapting both the problem and each solver.

## Be ready to discuss small changes

- Change the throughput target using settings and show that Assignments stay intact.
- Change a weekly maximum and explain why an existing invalid roster prevents saving a lower limit.
- Explain half-open time intervals: 07:00–15:00 and 15:00–23:00 meet at an endpoint without overlapping. Multiple adjacent same-day Assignments are currently allowed.
- Distinguish a coverage shortfall from a proof of infeasibility; the current product reports deficits and has no optimizer that could prove an optimum.
- Explain which behavior is a confirmed decision and which is a provisional default. Further Deputy/Legion manager-task research and optimizer selection belong to the candidate's next R&D pass.
