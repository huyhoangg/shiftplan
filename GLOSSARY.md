# Staff Scheduling

The assignment's vocabulary for building and reviewing a weekly staff roster.

## Language

**Schedule**:
A weekly roster with its own **Staff Members**, **Hourly Demand**, **Shift Definitions**, and **Assignments**.
_Avoid_: Calendar, plan

**Staff Member**:
A person available for assignment within a **Schedule**, with a maximum number of working hours per week.
_Avoid_: User, account

**Hourly Demand**:
The number of transactions for a weekday and clock hour, used to determine staffing needs.
_Avoid_: Required staff, assigned staff

**Shift Definition**:
A named interval with a start time and end time that can be staffed on a weekday.
_Avoid_: Assignment

**Assignment**:
One **Staff Member** working one **Shift Definition** on one weekday in a **Schedule**.
_Avoid_: Shift definition

**Staff-hour**:
One hour of work by one **Staff Member**; two people working the same hour contribute two staff-hours.
_Avoid_: Shift count, elapsed hours

**Utilization**:
The proportion of a **Staff Member**'s maximum weekly hours covered by their **Assignments** in a **Schedule**.
_Avoid_: Productivity, transaction throughput
