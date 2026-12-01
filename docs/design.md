# Agreed design

This document records confirmed answers from the design interview. The candidate then directed us to build the product first and defer scheduler/optimizer R&D. The manual product is implemented under the explicit provisional defaults in the README; unanswered interview questions have not been treated as accepted answers.

## Delivery

- Interview: Friday morning, understood to be 2026-12-04 in Vietnam time.
- Target: a complete local demo by Thursday evening, leaving time for a walkthrough.
- Prioritize required features, meaningful edge-case tests, and interview preparation before optional enhancements.
- Include sample data and clear startup commands. Authentication, hosted deployment, and employee availability are outside the initial scope.
- The candidate's available working hours have not been specified.

## Architecture

- FastAPI and SQLite backend; React and TypeScript frontend.
- Python owns CSV import, scheduling, constraint validation, and summary calculations.
- See [the backend decision](adr/0001-python-backend.md) for the reason.
- Keep the scheduler separate and allow replacing its optimizer through a domain interface; optimizer code must not own HTTP or persistence. See [the architectural decision](adr/0002-replaceable-optimizer.md) and [the proposed flow](scheduler-design.md).
- Current milestone: manual roster product, including shared pure validation and evaluation. Automatic generation is deferred; no initial heuristic or solver has been chosen.

## Scheduling priorities

- First address demand coverage; then balance each employee's assigned hours as a proportion of their weekly maximum.
- For example, 16/20 hours and 32/40 hours are equally utilized.
- Avoid zero or near-zero assignments while others are full when a valid redistribution exists.
- Do not create unnecessary work merely to fill weekly limits.
- The exact algorithm, staffing conversion, shift restrictions, and infeasibility reporting remain to be settled.

## Manual edits

- Reject assignments that would exceed an employee's weekly maximum or overlap another assignment for that employee. Explain the rejection.
- Allow removal that creates a coverage shortage and display the resulting shortage.
- Apply the same constraint validation to automatic and manual assignments.
- Policies for editing shift definitions or lowering weekly limits after assignments exist remain open.

## Provisional product defaults

To support the authorized product milestone, demand conversion currently defaults to an editable 20 transactions per staff-hour; shifts use whole hours within a day; and changes to shift times or weekly limits are checked against existing assignments. Multiple adjacent shifts per person/day are allowed: the proposed one-shift-per-day restriction was never accepted. These defaults are documented separately from the confirmed scheduling objectives and may change after R&D.
