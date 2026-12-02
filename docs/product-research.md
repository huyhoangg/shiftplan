# Product research

Official documentation was reviewed on 2026-12-01, before the initial implementation. This is documentation-based evidence, not a completed hands-on product or manager-task study.

## Deputy

The [Smart Scheduling walkthrough](https://help.deputy.com/hc/en-au/articles/5824879633551-Try-a-Smart-Scheduling-exercise-with-our-sample-data) separates hourly staffing requirements, creation of empty shifts, and assignment of eligible employees. Assignment priorities include equal hours or lowest cost. It also compares scheduled totals against hour or wage budgets; this does not establish that those budgets are hard constraints.

The [Schedule overview](https://help.deputy.com/hc/en-au/articles/4688713423759-Schedule-overview) describes employee and area views, per-person totals, open shifts, and draft/published schedules.

## Legion

The [Labor Optimization page](https://legion.co/products/labor-optimization/) separates a demand-based labor plan from schedule generation and describes staffing plans at 15-, 30-, or 60-minute granularity.

The [Automated Scheduling datasheet](https://legion.co/resources/datasheets/automated-scheduling-datasheet/pdf/legion-automated-scheduling-datasheet-3/) describes warnings when manager edits violate configured rules. Its weighted Schedule Score includes demand coverage, compliance, budget, and availability. It also describes recurring shifts and employee preferences.

These are vendor descriptions. The sources do not disclose a complete optimization algorithm, fairness definition, score formula, or behavior when constraints make coverage impossible.

## Current adaptations and limits

The current employee-by-week roster, per-person hours, separate demand view, and immediate validation/coverage feedback reflect the documented ideas above. The deliberate difference is to expose missing Staff-hours and Utilization separately rather than introduce an aggregate quality score; the throughput target is an explicit editable assumption rather than a forecasting claim.

The visual palette, typography, and detailed layout were independently designed. Direct trial use, screen-by-screen comparison, and completed manager tasks in Deputy/Legion have not been established. The candidate explicitly deferred additional research and will add those findings separately. This remains a limitation for the complete assignment; it is not a blocker for the approved manual-product tickets. The first optimizer is now CP-SAT, using the separately agreed policies documented in [scheduler design](scheduler-design.md).


## Evidence still needed for assignment section 2.8

The candidate still needs to record findings for building a week, adding busy-Saturday cover, replacing an absent person, and checking weekly limits in Deputy and Legion. For each task, state the source or product version observed, the steps supported, useful interactions, friction, and the resulting Shiftplan decision. Record whether the observation came from a trial, help article, or demo video. The assignment permits documentation and demo sources when suitable trial access is unavailable.

The existing notes establish adopted concepts and a deliberate difference. The task-specific observations remain outstanding. Candidate execution of the same tasks in Shiftplan should be recorded after the [walkthrough](walkthrough.md), together with any friction found and resolved.
