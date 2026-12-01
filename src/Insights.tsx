import { useState } from "react";
import { Activity, BarChart3, Clock3, TrendingUp } from "lucide-react";
import { Avatar, Empty, HoursBar, Stat } from "./components";
import {
  DAYS,
  SHORT_DAYS,
  number,
  percent,
  time,
  type Schedule,
} from "./types";

export function Insights({ schedule }: { schedule: Schedule }) {
  const [day, setDay] = useState(0);
  const { summary } = schedule;
  const ratio = (value: number | null) =>
    value === null ? "—" : number(value);
  const maxHours = Math.max(
    ...summary.daily.map((item) =>
      Math.max(item.staff_hours, item.required_staff_hours),
    ),
    1,
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SEE THE WHOLE PICTURE</div>
          <h1>
            Weekly insights<span className="heading-dot">.</span>
          </h1>
          <p>Understand coverage, workload, and the impact of every shift.</p>
        </div>
        <span className="badge teal">
          <Activity size={15} /> Updates with your roster
        </span>
      </div>
      <div className="stats-grid">
        <Stat
          label="Weekly transactions"
          value={summary.has_demand ? number(summary.total_transactions) : "—"}
          note="Total across all imported hours"
          icon={BarChart3}
        />
        <Stat
          label="Scheduled staff-hours"
          value={`${number(summary.staff_hours)}h`}
          note={`${number(summary.weekly_capacity - summary.staff_hours)}h available capacity`}
          icon={Clock3}
          tone="blue"
        />
        <Stat
          label="Overall transactions / hour"
          value={ratio(summary.overall_ratio)}
          note="Total transactions ÷ total staff-hours"
          icon={TrendingUp}
          tone="teal"
        />
        <Stat
          label="Mean hourly ratio"
          value={ratio(summary.mean_staffed_cell_ratio)}
          note="Average across staffed day/hour cells"
          icon={Activity}
          tone="pink"
        />
      </div>
      <div className="insights-grid">
        <section className="panel">
          <div className="panel-toolbar">
            <h2>Coverage through the week</h2>
            <span className="badge neutral">
              {percent(summary.coverage)} covered
            </span>
          </div>
          <div
            className="bar-chart"
            role="img"
            aria-label="Scheduled and required staff-hours by weekday"
          >
            {summary.daily.map((item) => (
              <div className="chart-column" key={item.weekday}>
                <div className="bar-value">{number(item.staff_hours)}h</div>
                <div className="bar-pair">
                  <span
                    className="chart-bar required"
                    style={{
                      height: `${(item.required_staff_hours / maxHours) * 100}%`,
                    }}
                    title={`${number(item.required_staff_hours)} required staff-hours`}
                  />
                  <span
                    className="chart-bar scheduled"
                    style={{
                      height: `${(item.staff_hours / maxHours) * 100}%`,
                    }}
                    title={`${number(item.staff_hours)} scheduled staff-hours`}
                  />
                </div>
                <span className="chart-label">{SHORT_DAYS[item.weekday]}</span>
              </div>
            ))}
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-dot violet" /> Scheduled staff-hours
            </span>
            <span>
              <i className="legend-dot muted" /> Required staff-hours
            </span>
          </div>
          <p className="chart-note">
            Hourly coverage is checked separately: enough total hours alone does
            not guarantee the right hours are staffed.
          </p>
        </section>
        <section className="panel">
          <div className="panel-toolbar">
            <h2>Team workload</h2>
            <span className="subtle">Hours / weekly limit</span>
          </div>
          <div className="workload-list">
            {!schedule.staff.length ? (
              <Empty
                title="No team members yet"
                description="Add your team to compare workloads."
              />
            ) : (
              schedule.staff.map((person, index) => {
                const usage = summary.per_staff.find(
                  (item) => item.staff_id === person.id,
                )!;
                return (
                  <div className="workload-row" key={person.id}>
                    <div className="person-inline">
                      <Avatar name={person.name} index={index} small />
                      <strong>{person.name}</strong>
                    </div>
                    <HoursBar
                      hours={usage.hours}
                      max={usage.max_hours}
                      compact
                    />
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
      <section className="panel">
        <div className="panel-toolbar">
          <div className="toolbar-title">
            <h2>Hourly breakdown</h2>
            <span className="subtle">{DAYS[day]}</span>
          </div>
          <label className="select-wrap">
            <select
              aria-label="Breakdown day"
              value={day}
              onChange={(event) => setDay(Number(event.target.value))}
            >
              {DAYS.map((name, index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="table-scroll">
          <table className="detail-table">
            <thead>
              <tr>
                <th>Hour</th>
                <th>Transactions</th>
                <th>Required staff</th>
                <th>Assigned staff</th>
                <th>Transactions / staff-hour</th>
                <th>Coverage</th>
              </tr>
            </thead>
            <tbody>
              {summary.hourly
                .filter((cell) => cell.weekday === day)
                .map((cell) => (
                  <tr key={cell.hour}>
                    <th scope="row">
                      {time(cell.hour)}–{time(cell.hour + 1)}
                    </th>
                    <td>
                      {summary.has_demand ? number(cell.transactions) : "—"}
                    </td>
                    <td>{summary.has_demand ? cell.required : "—"}</td>
                    <td>{cell.assigned}</td>
                    <td>{ratio(cell.transactions_per_staff_hour)}</td>
                    <td>
                      <span
                        className={`badge ${cell.shortage ? "amber" : cell.required ? "teal" : "neutral"}`}
                      >
                        {cell.shortage
                          ? `${cell.shortage} needed`
                          : cell.required
                            ? "Covered"
                            : "No demand"}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
