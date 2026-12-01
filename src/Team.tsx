import { useState } from "react";
import { Clock3, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { Avatar, Empty, HoursBar } from "./components";
import { number, type Schedule, type Staff } from "./types";

export function Team({
  schedule,
  onEdit,
  onDelete,
  busy,
}: {
  schedule: Schedule;
  onEdit: (person?: Staff) => void;
  onDelete: (person: Staff) => void;
  busy: boolean;
}) {
  const [search, setSearch] = useState("");
  const people = schedule.staff.filter((person) =>
    person.name.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">THE PEOPLE BEHIND THE PLAN</div>
          <h1>
            Your team<span className="heading-dot">.</span>
          </h1>
          <p>Give everyone a place in the week, with clear working limits.</p>
        </div>
        <button
          className="button primary"
          onClick={() => onEdit()}
          disabled={busy}
        >
          <Plus size={18} /> Add team member
        </button>
      </div>
      <div className="team-banner">
        <div className="team-banner-icon">
          <Users size={27} />
        </div>
        <div>
          <h2>{schedule.staff.length} people. One balanced week.</h2>
          <p>
            {number(schedule.summary.staff_hours)} scheduled hours out of{" "}
            {number(schedule.summary.weekly_capacity)} available.
          </p>
        </div>
        <span className="badge violet">
          <Clock3 size={14} /> Weekly limits enforced
        </span>
      </div>
      <section className="panel">
        <div className="panel-toolbar">
          <div className="toolbar-title">
            <h2>Team directory</h2>
            <span className="badge neutral">
              {schedule.staff.length} members
            </span>
          </div>
          <label className="search">
            <Search size={17} />
            <input
              aria-label="Search team"
              placeholder="Search your team…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
        {!people.length ? (
          <Empty
            icon={Users}
            title={
              schedule.staff.length
                ? "No matching people"
                : "Make room for your team"
            }
            description={
              schedule.staff.length
                ? "Try searching for another name."
                : "Add a name and weekly hour limit to start scheduling."
            }
            action={
              !schedule.staff.length && (
                <button className="button primary" onClick={() => onEdit()}>
                  Add team member
                </button>
              )
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="directory-table">
              <thead>
                <tr>
                  <th>Team member</th>
                  <th>Weekly limit</th>
                  <th>Assigned shifts</th>
                  <th>Hours & utilization</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => {
                  const index = schedule.staff.indexOf(person);
                  const usage = schedule.summary.per_staff.find(
                    (item) => item.staff_id === person.id,
                  )!;
                  return (
                    <tr key={person.id}>
                      <td>
                        <div className="person-inline">
                          <Avatar name={person.name} index={index} />
                          <div>
                            <strong>{person.name}</strong>
                            <small>
                              {usage.hours
                                ? "Scheduled this week"
                                : "No shifts assigned yet"}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <b>{number(person.max_hours)}h</b>
                        <small>maximum per week</small>
                      </td>
                      <td>
                        {
                          schedule.assignments.filter(
                            (item) => item.staff_id === person.id,
                          ).length
                        }{" "}
                        shifts
                      </td>
                      <td>
                        <HoursBar hours={usage.hours} max={person.max_hours} />
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="icon-button"
                            onClick={() => onEdit(person)}
                            aria-label={`Edit ${person.name}`}
                            disabled={busy}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            className="icon-button danger-text"
                            onClick={() => onDelete(person)}
                            aria-label={`Delete ${person.name}`}
                            disabled={busy}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
