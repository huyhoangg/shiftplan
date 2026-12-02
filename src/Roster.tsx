import { useState, type ReactNode } from "react";
import {
  ArrowDownToLine,
  CalendarDays,
  Check,
  CirclePlus,
  Clock3,
  Plus,
  Search,
  SlidersHorizontal,
  Users,
  AlertTriangle,
  X,
} from "lucide-react";
import { Avatar, Empty, HoursBar, Stat } from "./components";
import {
  DAYS,
  SHORT_DAYS,
  number,
  percent,
  time,
  type Assignment,
  type Schedule,
  type Staff,
} from "./types";

type Props = {
  schedule: Schedule;
  busy: boolean;
  schedulerAction?: ReactNode;
  onAssign: (person?: string, day?: number, value?: Assignment) => void;
  onStaff: (person?: Staff) => void;
  onDemand: () => void;
  onSettings: () => void;
};

export function Roster({
  schedule,
  busy,
  schedulerAction,
  onAssign,
  onStaff,
  onDemand,
  onSettings,
}: Props) {
  const [query, setQuery] = useState("");
  const [shiftFilter, setShiftFilter] = useState("all");
  const { summary } = schedule;
  const filtered = schedule.staff.filter((person) =>
    person.name.toLowerCase().includes(query.toLowerCase()),
  );
  const actualFilter = schedule.shifts.some((shift) => shift.id === shiftFilter)
    ? shiftFilter
    : "all";

  function exportRoster() {
    const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const rows = [
      ["Employee", "Day", "Shift", "Start", "End", "Hours"],
      ...schedule.assignments.map((item) => {
        const person = schedule.staff.find(
          (person) => person.id === item.staff_id,
        )!;
        const shift = schedule.shifts.find(
          (shift) => shift.id === item.shift_id,
        )!;
        return [
          person.name,
          DAYS[item.weekday],
          shift.name,
          time(shift.start_hour),
          time(shift.end_hour),
          String(shift.end_hour - shift.start_hour),
        ];
      }),
    ];
    const url = URL.createObjectURL(
      new Blob(
        ["\uFEFF" + rows.map((row) => row.map(escape).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "weekly-roster.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PLAN WITH CONFIDENCE</div>
          <h1>
            Weekly schedule<span className="heading-dot">.</span>
          </h1>
          <p>A clear view of your team’s week. Every shift, in balance.</p>
        </div>
        <div className="heading-actions">
          {schedulerAction}
          <button
            className="button secondary"
            onClick={exportRoster}
            disabled={!schedule.assignments.length}
          >
            <ArrowDownToLine size={17} /> Export CSV
          </button>
          <button
            className="button primary"
            disabled={busy || !schedule.staff.length || !schedule.shifts.length}
            onClick={() => onAssign()}
          >
            <Plus size={18} /> Assign shift
          </button>
        </div>
      </div>
      <div className="stats-grid">
        <Stat
          label="Scheduled hours"
          value={`${number(summary.staff_hours)}h`}
          note={`of ${number(summary.weekly_capacity)}h team capacity`}
          icon={Clock3}
        />
        <Stat
          label="Demand covered"
          value={percent(summary.coverage)}
          note={
            summary.has_demand
              ? summary.shortage_hours
                ? `${number(summary.shortage_hours)} staff-hours still needed`
                : "All hourly staffing targets met"
              : "Upload demand to see coverage"
          }
          icon={summary.shortage_hours ? AlertTriangle : Check}
          tone={summary.shortage_hours ? "amber" : "teal"}
        />
        <Stat
          label="Team members"
          value={String(schedule.staff.length)}
          note={`${schedule.assignments.length} shifts assigned this week`}
          icon={Users}
          tone="blue"
        />
        <Stat
          label="Weekly transactions"
          value={summary.has_demand ? number(summary.total_transactions) : "—"}
          note={
            summary.has_demand
              ? `${number(schedule.transactions_per_staff_hour)} transactions / staff-hour target`
              : "No demand data yet"
          }
          icon={CalendarDays}
          tone="pink"
        />
      </div>
      <section className="panel roster-panel" aria-label="Weekly roster">
        <div className="panel-toolbar">
          <div className="toolbar-title">
            <CalendarDays size={20} />
            <h2>Team roster</h2>
            <span className="badge neutral">Weekly template</span>
          </div>
          <button className="text-button" onClick={onSettings}>
            <SlidersHorizontal size={16} /> Shift settings
          </button>
        </div>
        <div className="roster-controls">
          <label className="search">
            <Search size={17} />
            <input
              aria-label="Search roster"
              placeholder="Find a team member…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="icon-button"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </label>
          <div className="roster-filters">
            <label className="select-wrap">
              <select
                aria-label="Filter by shift"
                value={actualFilter}
                onChange={(event) => setShiftFilter(event.target.value)}
              >
                <option value="all">All shifts</option>
                {schedule.shifts.map((shift) => (
                  <option key={shift.id} value={shift.id}>
                    {shift.name}
                  </option>
                ))}
              </select>
            </label>
            <span className="subtle">{filtered.length} people</span>
          </div>
        </div>
        {!schedule.staff.length ? (
          <Empty
            icon={Users}
            title="Your team starts here"
            description="Add your first team member, then assign their shifts for the week."
            action={
              <button className="button primary" onClick={() => onStaff()}>
                <Plus size={17} /> Add team member
              </button>
            }
          />
        ) : !filtered.length ? (
          <Empty
            icon={Search}
            title="No matching team members"
            description="Try a different name or clear your search."
            action={
              <button className="button secondary" onClick={() => setQuery("")}>
                Clear search
              </button>
            }
          />
        ) : (
          <div className="roster-scroll">
            <table className="roster-table">
              <thead>
                <tr>
                  <th className="person-column">Team member</th>
                  {SHORT_DAYS.map((day, index) => (
                    <th key={day} className={index >= 5 ? "weekend" : ""}>
                      <span>{day}</span>
                      <small>
                        {schedule.summary.daily[index].assignments} shifts
                      </small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((person) => {
                  const staffIndex = schedule.staff.findIndex(
                    (item) => item.id === person.id,
                  );
                  const hours = summary.per_staff.find(
                    (item) => item.staff_id === person.id,
                  )!;
                  return (
                    <tr key={person.id}>
                      <th scope="row" className="person-column">
                        <button
                          className="person-button"
                          onClick={() => onStaff(person)}
                        >
                          <Avatar name={person.name} index={staffIndex} />
                          <span>
                            {person.name}
                            <small>Team member</small>
                          </span>
                        </button>
                        <HoursBar
                          hours={hours.hours}
                          max={hours.max_hours}
                          compact
                        />
                      </th>
                      {DAYS.map((day, dayIndex) => {
                        const all = schedule.assignments.filter(
                          (item) =>
                            item.staff_id === person.id &&
                            item.weekday === dayIndex,
                        );
                        const items = all
                          .filter(
                            (item) =>
                              actualFilter === "all" ||
                              item.shift_id === actualFilter,
                          )
                          .sort(
                            (a, b) =>
                              schedule.shifts.find((s) => s.id === a.shift_id)!
                                .start_hour -
                              schedule.shifts.find((s) => s.id === b.shift_id)!
                                .start_hour,
                          );
                        return (
                          <td
                            key={day}
                            className={dayIndex >= 5 ? "weekend" : ""}
                          >
                            <div className="roster-cell">
                              {items.map((item) => {
                                const shift = schedule.shifts.find(
                                  (shift) => shift.id === item.shift_id,
                                )!;
                                return (
                                  <button
                                    key={item.id}
                                    id={`assignment-${item.id}`}
                                    disabled={busy}
                                    className={`shift-tile ${shift.color}`}
                                    onClick={() =>
                                      onAssign(person.id, dayIndex, item)
                                    }
                                    aria-label={`Edit ${person.name}, ${day}, ${shift.name}`}
                                  >
                                    <span className="shift-name">
                                      {shift.name}
                                    </span>
                                    <span className="shift-time">
                                      {time(shift.start_hour)}–
                                      {time(shift.end_hour)}
                                    </span>
                                    <small>
                                      {shift.end_hour - shift.start_hour} hours
                                    </small>
                                  </button>
                                );
                              })}
                              <button
                                id={`assign-${person.id}-${dayIndex}`}
                                className={`add-cell ${items.length ? "has-shift" : ""}`}
                                disabled={busy || !schedule.shifts.length}
                                onClick={() => onAssign(person.id, dayIndex)}
                                aria-label={`Assign shift to ${person.name} on ${day}`}
                              >
                                <Plus size={15} />
                                {!items.length && (
                                  <span>
                                    {all.length ? "Add shift" : "Day off"}
                                  </span>
                                )}
                              </button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th className="person-column">
                    <span className="coverage-label">Daily coverage</span>
                    <small>Against hourly demand</small>
                  </th>
                  {summary.daily.map((day) => (
                    <td key={day.weekday}>
                      <div
                        className={`daily-coverage ${day.coverage === null ? "unknown" : day.shortage_hours ? "short" : "covered"}`}
                      >
                        <span>
                          {day.coverage === null
                            ? "No demand"
                            : day.shortage_hours
                              ? `${number(day.shortage_hours)}h needed`
                              : "Covered"}
                        </span>
                        <div className="coverage-track">
                          <span
                            style={{
                              width: `${day.coverage === null ? 0 : day.coverage * 100}%`,
                            }}
                          />
                        </div>
                        <small>{number(day.staff_hours)} staff-hours</small>
                      </div>
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <div className="roster-footer">
          <div className="legend">
            {schedule.shifts.map((shift) => (
              <span key={shift.id}>
                <i className={`legend-dot ${shift.color}`} />
                {shift.name}{" "}
                <span className="legend-time">
                  {time(shift.start_hour)}–{time(shift.end_hour)}
                </span>
              </span>
            ))}
          </div>
          <button className="text-button" onClick={() => onStaff()}>
            <CirclePlus size={16} /> Add team member
          </button>
        </div>
      </section>
      <div
        className={`notice ${summary.shortage_hours ? "notice-warning" : ""}`}
      >
        {summary.shortage_hours ? (
          <AlertTriangle size={20} />
        ) : (
          <Check size={20} />
        )}
        <div>
          <strong>
            {!summary.has_demand
              ? "Bring demand into the picture"
              : summary.shortage_hours
                ? "A few hours could use a hand"
                : "Looking good. Your demand is covered."}
          </strong>
          <p>
            {!summary.has_demand
              ? "Upload your transaction report to compare staffing with each hour’s demand."
              : summary.shortage_hours
                ? "Check the hourly breakdown to see exactly where more coverage is needed."
                : "Weekly hour limits and overlapping shifts are checked whenever you make a change."}
          </p>
        </div>
        <button className="text-button" onClick={onDemand}>
          {summary.has_demand ? "View demand" : "Upload CSV"}
        </button>
      </div>
    </>
  );
}
