import { useState, type FormEvent } from "react";
import { Clock3, Pencil, Plus, Trash2 } from "lucide-react";
import { Empty } from "./components";
import { time, type Schedule, type Shift } from "./types";

type Props = {
  schedule: Schedule;
  busy: boolean;
  onShift: (value?: Shift) => void;
  onDeleteShift: (value: Shift) => void;
  onSave: (name: string, target: number) => void;
  onClear: () => void;
  onDeleteSchedule: () => void;
};

export function Settings({
  schedule,
  busy,
  onShift,
  onDeleteShift,
  onSave,
  onClear,
  onDeleteSchedule,
}: Props) {
  const [name, setName] = useState(schedule.name);
  const [target, setTarget] = useState(
    String(schedule.transactions_per_staff_hour),
  );
  function save(event: FormEvent) {
    event.preventDefault();
    onSave(name, Number(target));
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MAKE THE WEEK YOURS</div>
          <h1>
            Schedule settings<span className="heading-dot">.</span>
          </h1>
          <p>Define the shifts and staffing targets that fit your team.</p>
        </div>
      </div>
      <section className="panel settings-panel">
        <div className="panel-toolbar">
          <div>
            <h2>Schedule details</h2>
            <p className="subtle">
              Each schedule has its own team, demand, and assignments.
            </p>
          </div>
        </div>
        <form className="settings-form" onSubmit={save}>
          <label>
            Schedule name
            <input
              name="name"
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            Transactions per staff-hour
            <input
              name="target"
              required
              type="number"
              min={1}
              max={1000}
              step={1}
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            />
            <small>
              One person minimum per imported open hour. Missing coverage is
              shown as a warning.
            </small>
          </label>
          <button
            className="button primary"
            disabled={
              busy ||
              (name === schedule.name &&
                Number(target) === schedule.transactions_per_staff_hour)
            }
          >
            Save changes
          </button>
        </form>
      </section>
      <section className="panel settings-panel">
        <div className="panel-toolbar">
          <div>
            <h2>Shift definitions</h2>
            <p className="subtle">
              Whole-hour shifts within the same day. Adjacent shifts may share
              an endpoint.
            </p>
          </div>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => onShift()}
          >
            <Plus size={17} /> Add shift
          </button>
        </div>
        {!schedule.shifts.length ? (
          <Empty
            icon={Clock3}
            title="Define your first shift"
            description="Choose the working hours your team can be assigned to."
          />
        ) : (
          <div className="shift-definitions">
            {schedule.shifts.map((shift) => (
              <div key={shift.id} className="shift-definition">
                <div className={`shift-definition-icon ${shift.color}`}>
                  <Clock3 size={22} />
                </div>
                <div>
                  <strong>{shift.name}</strong>
                  <p>
                    {time(shift.start_hour)}–{time(shift.end_hour)}{" "}
                    <span>· {shift.end_hour - shift.start_hour} hours</span>
                  </p>
                  <small>
                    {
                      schedule.assignments.filter(
                        (item) => item.shift_id === shift.id,
                      ).length
                    }{" "}
                    assignments this week
                  </small>
                </div>
                <div className="row-actions">
                  <button
                    className="icon-button"
                    disabled={busy}
                    onClick={() => onShift(shift)}
                    aria-label={`Edit ${shift.name}`}
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    className="icon-button danger-text"
                    disabled={busy}
                    onClick={() => onDeleteShift(shift)}
                    aria-label={`Delete ${shift.name}`}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="panel settings-panel danger-panel">
        <div className="panel-toolbar">
          <div>
            <h2>Start fresh</h2>
            <p className="subtle">
              You will be asked to confirm before anything is removed.
            </p>
          </div>
        </div>
        <div className="danger-row">
          <div>
            <strong>Clear assignments</strong>
            <p>
              Keep the team, shift definitions, and demand. Remove the current
              roster.
            </p>
          </div>
          <button
            className="button danger-outline"
            disabled={busy || !schedule.assignments.length}
            onClick={onClear}
          >
            Clear roster
          </button>
        </div>
        <div className="danger-row">
          <div>
            <strong>Delete schedule</strong>
            <p>Remove this schedule and all of its data.</p>
          </div>
          <button
            className="button danger-outline"
            disabled={busy}
            onClick={onDeleteSchedule}
          >
            Delete schedule
          </button>
        </div>
      </section>
    </>
  );
}
