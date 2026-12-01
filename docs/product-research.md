# Product research

Reviewed on 2026-12-01, before choosing the roster and scheduling design. These are documented product features; proposed adaptations remain undecided.

## Deputy

The [Smart Scheduling walkthrough](https://help.deputy.com/hc/en-au/articles/5824879633551-Try-a-Smart-Scheduling-exercise-with-our-sample-data) separates hourly staffing requirements, creation of empty shifts, and assignment of eligible employees. Assignment priorities include equal hours or lowest cost. It also compares scheduled totals against hour or wage budgets; this does not establish that those budgets are hard constraints.

The [Schedule overview](https://help.deputy.com/hc/en-au/articles/4688713423759-Schedule-overview) describes employee and area views, per-person totals, open shifts, and draft/published schedules.

## Legion

The [Labor Optimization page](https://legion.co/products/labor-optimization/) separates a demand-based labor plan from schedule generation and describes staffing plans at 15-, 30-, or 60-minute granularity.

The [Automated Scheduling datasheet](https://legion.co/resources/datasheets/automated-scheduling-datasheet/pdf/legion-automated-scheduling-datasheet-3/) describes warnings when manager edits violate configured rules. Its weighted Schedule Score includes demand coverage, compliance, budget, and availability. It also describes recurring shifts and employee preferences.

These are vendor descriptions. The sources do not disclose a complete optimization algorithm, fairness definition, score formula, or behavior when constraints make coverage impossible.

## Pending design decisions

After the design interview, record which ideas this implementation adopts and at least one deliberate difference, then include the required concise research note in the README. No product capability above is itself a requirement for this take-home.
