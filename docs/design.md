# Agreed design

This document records confirmed design decisions. The manual product was built first. After R&D, the candidate selected CP-SAT and confirmed the automatic scheduling policies below. The manual and automatic workflows are implemented under Specs #1 and #8.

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
- Keep the scheduler separate and allow replacing its optimizer through a domain interface; optimizer code must not own HTTP or persistence. See [the architectural decision](adr/0002-replaceable-optimizer.md) and [the implemented flow](scheduler-design.md).
- The scheduler uses OR-Tools CP-SAT to propose a full weekly roster. The manager reviews the proposal, then applies it to replace the week or dismisses it. Shared validation and evaluation are authoritative for both manual and generated Assignments.

## Scheduling priorities

- Optimize unstaffed open hours, weighted shortage, excess staffing, Utilization range, and Utilization L1 deviation in that priority order. Each later objective preserves earlier values.
- Reducing demand shortages takes priority over reducing excess staffing. An additional 8-hour shift may be selected to cover one missing staff-hour even when it adds seven excess staff-hours.
- Among rosters with equal coverage objective values, minimize excess staffing before improving utilization fairness.
- For example, 16/20 hours and 32/40 hours are equally utilized.
- Avoid zero or near-zero assignments while others are full when a valid redistribution exists.
- Do not create unnecessary work merely to fill weekly limits.
- Use the Schedule's saved, manager-editable transactions-per-staff-hour target. Capacity-calibrated target suggestions and target-free optimization are deferred.
- Managers may apply valid proposals with shortages or a time limit. Show remaining shortages and clearly identify results whose optimality has not been proven. A solve with no valid proposal preserves the saved roster and reports its failure.
- Automatic scheduling has no fixed solve deadline or response-time SLA for this milestone. Measure generation duration on the sample workflow and provide loading feedback. Execution tuning can follow measured behavior.

## Manual edits

- Reject assignments that would exceed an employee's weekly maximum or overlap another assignment for that employee. Explain the rejection.
- Allow removal that creates a coverage shortage and display the resulting shortage.
- Apply the same constraint validation to automatic and manual assignments.
- Edits to Shift Definitions and lower weekly limits are rejected when they would invalidate saved Assignments. A preview based on changed scheduling inputs or Assignments must be regenerated before application.

## Current defaults and limits

Demand conversion defaults to an editable 20 transactions per Staff-hour. The README explains the demo assumption and its service-calibration limit. Shifts use whole hours within a day, and multiple adjacent same-day Assignments are allowed. These interval rules apply to both workflows. Availability, skills, breaks, daily-hour limits, and overnight shifts remain outside this scope.
