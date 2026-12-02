import { useEffect, useRef, useState } from "react";
import { LoaderCircle, WandSparkles } from "lucide-react";
import { ErrorMessage, Modal } from "./components";
import { json, request } from "./api";
import {
  DAYS,
  SHORT_DAYS,
  number,
  percent,
  time,
  type Schedule,
} from "./types";
import "./auto-scheduler.css";

type Proposal = {
  id: string;
  schedule: Schedule;
  summary: Schedule["summary"];
  status: "optimal" | "feasible";
  termination: string;
  solve_seconds: number;
};

export function AutoScheduler({
  schedule,
  busy,
  onApplied,
}: {
  schedule: Schedule;
  busy: boolean;
  onApplied: (schedule: Schedule) => void;
}) {
  const [open, setOpen] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [phase, setPhase] = useState<"idle" | "generating" | "applying">(
    "idle",
  );
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function generate() {
    controller.current?.abort();
    const operation = new AbortController();
    controller.current = operation;
    setOpen(true);
    setPhase("generating");
    setProposal(null);
    setError("");
    try {
      const next = await request<Proposal>(
        `/schedules/${schedule.id}/auto-schedule`,
        {
          method: "POST",
          signal: operation.signal,
        },
      );
      if (!operation.signal.aborted) setProposal(next);
    } catch (caught) {
      if (!operation.signal.aborted) setError((caught as Error).message);
    } finally {
      if (!operation.signal.aborted) setPhase("idle");
    }
  }

  function close() {
    if (phase === "applying") return;
    controller.current?.abort();
    setPhase("idle");
    setOpen(false);
    setProposal(null);
  }

  async function apply() {
    if (!proposal || phase !== "idle") return;
    const operation = new AbortController();
    controller.current = operation;
    setPhase("applying");
    setError("");
    try {
      const next = await request<Schedule>(
        `/schedules/${schedule.id}/auto-schedule/apply`,
        {
          ...json("POST", { proposal_id: proposal.id }),
          signal: operation.signal,
        },
      );
      if (!operation.signal.aborted) {
        onApplied(next);
        setOpen(false);
        setProposal(null);
      }
    } catch (caught) {
      if (!operation.signal.aborted) {
        setError((caught as Error).message);
        setProposal(null);
      }
    } finally {
      if (!operation.signal.aborted) setPhase("idle");
    }
  }

  return (
    <>
      <button
        id="auto-schedule"
        className="button secondary"
        disabled={busy}
        onClick={() => void generate()}
      >
        <WandSparkles size={17} /> Auto-schedule
      </button>
      {open && (
        <Modal
          title="Schedule proposal"
          description="Review a new roster for the whole week. Apply replaces all current assignments."
          onClose={close}
          fallbackFocusId="auto-schedule"
        >
          <div className="auto-preview" aria-busy={phase !== "idle"}>
            {phase === "generating" && (
              <p role="status">
                <LoaderCircle size={18} className="spin" /> Building your weekly
                proposal…
              </p>
            )}
            {error && <ErrorMessage message={error} />}
            {proposal && <ProposalView proposal={proposal} />}
            <div className="modal-footer">
              <button
                className="button secondary"
                disabled={phase === "applying"}
                onClick={close}
              >
                Cancel
              </button>
              {phase === "idle" && (
                <button
                  className="button secondary"
                  onClick={() => void generate()}
                >
                  {proposal ? "Generate again" : "Try again"}
                </button>
              )}
              {proposal && (
                <button
                  className="button primary"
                  disabled={phase !== "idle"}
                  onClick={() => void apply()}
                >
                  {phase === "applying" ? "Applying…" : "Apply proposal"}
                </button>
              )}
            </div>
            {phase === "applying" && (
              <p role="status">Saving the reviewed roster…</p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

function ProposalView({ proposal }: { proposal: Proposal }) {
  const [day, setDay] = useState(0);
  const { schedule, summary } = proposal;
  return (
    <>
      <p role="status">
        {proposal.status === "optimal"
          ? "Optimal proposal"
          : "Feasible proposal · optimality not proven"}
        {" · "}Solved in {number(proposal.solve_seconds)}s
      </p>
      {proposal.status === "feasible" && (
        <p>
          {proposal.termination === "time_limit"
            ? "The solver reached its configured time limit."
            : "Search ended before all objectives were proven."}
        </p>
      )}
      <p>
        Target: {schedule.transactions_per_staff_hour} transactions per
        staff-hour.
      </p>
      <div className="auto-totals">
        <span>
          <strong>{percent(summary.coverage)}</strong> coverage
        </span>
        <span>
          <strong>{number(summary.staff_hours)}h</strong> scheduled
        </span>
        <span>
          <strong>{number(summary.shortage_hours)}h</strong> shortage remains
        </span>
      </div>
      {summary.shortage_hours > 0 && (
        <p className="auto-shortage">
          You can apply this proposal and adjust remaining gaps manually.
        </p>
      )}
      <h3>Proposal roster</h3>
      <div
        className="auto-table-scroll"
        tabIndex={0}
        role="region"
        aria-label="Proposed weekly assignments"
      >
        <table className="auto-table">
          <thead>
            <tr>
              <th scope="col">Staff member</th>
              {SHORT_DAYS.map((d) => (
                <th scope="col" key={d}>
                  {d}
                </th>
              ))}
              <th scope="col">Hours / limit</th>
              <th scope="col">Utilization</th>
            </tr>
          </thead>
          <tbody>
            {schedule.staff.map((person) => {
              const stats = summary.per_staff.find(
                (p) => p.staff_id === person.id,
              )!;
              return (
                <tr key={person.id}>
                  <th scope="row">{person.name}</th>
                  {DAYS.map((_, weekday) => (
                    <td key={weekday}>
                      {schedule.assignments
                        .filter(
                          (a) =>
                            a.staff_id === person.id && a.weekday === weekday,
                        )
                        .map((a) => {
                          const shift = schedule.shifts.find(
                            (s) => s.id === a.shift_id,
                          )!;
                          return (
                            <div key={a.id}>
                              {shift.name}
                              <small>
                                {time(shift.start_hour)}–{time(shift.end_hour)}
                              </small>
                            </div>
                          );
                        })}
                    </td>
                  ))}
                  <td>
                    {number(stats.hours)}h / {number(stats.max_hours)}h
                  </td>
                  <td>{percent(stats.utilization)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <label className="auto-day">
        Hourly coverage
        <select
          aria-label="Proposal coverage day"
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
      <div
        className="auto-table-scroll"
        tabIndex={0}
        role="region"
        aria-label={`${DAYS[day]} proposed coverage`}
      >
        <table className="auto-table">
          <thead>
            <tr>
              <th scope="col">Hour</th>
              <th scope="col">Transactions</th>
              <th scope="col">Required</th>
              <th scope="col">Scheduled</th>
              <th scope="col">Gap</th>
            </tr>
          </thead>
          <tbody>
            {summary.hourly
              .filter((c) => c.weekday === day)
              .map((cell) => (
                <tr key={cell.hour} className={cell.shortage ? "auto-gap" : ""}>
                  <th scope="row">{time(cell.hour)}</th>
                  <td>{number(cell.transactions)}</td>
                  <td>{cell.required}</td>
                  <td>{cell.assigned}</td>
                  <td>{cell.shortage}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
