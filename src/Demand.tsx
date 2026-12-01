import { useRef, useState, type FormEvent } from "react";
import {
  ArrowDownToLine,
  FileSpreadsheet,
  Info,
  Upload,
  CheckCircle2,
} from "lucide-react";
import { SHORT_DAYS, number, time, type Schedule } from "./types";

type Props = {
  schedule: Schedule;
  busy: boolean;
  onUpload: (file: File) => void;
  onSample: () => void;
  onTarget: (value: number) => void;
};

export function Demand({
  schedule,
  busy,
  onUpload,
  onSample,
  onTarget,
}: Props) {
  const [view, setView] = useState<"transactions" | "staffing">("transactions");
  const [dragging, setDragging] = useState(false);
  const [target, setTarget] = useState(
    String(schedule.transactions_per_staff_hour),
  );
  const input = useRef<HTMLInputElement>(null);
  const { summary } = schedule;
  const hours = [...new Set(summary.hourly.map((cell) => cell.hour))];
  const max = Math.max(...schedule.demand.map((item) => item.transactions), 1);
  function updateTarget(event: FormEvent) {
    event.preventDefault();
    onTarget(Number(target));
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">LET DEMAND GUIDE THE WEEK</div>
          <h1>
            Demand & coverage<span className="heading-dot">.</span>
          </h1>
          <p>
            Turn hourly transactions into a clear picture of staffing needs.
          </p>
        </div>
        <a href="/api/sample-demand.csv" download className="button secondary">
          <ArrowDownToLine size={17} /> Sample CSV
        </a>
      </div>
      <div className="demand-top">
        <section
          className={`upload-card ${dragging ? "dragging" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file && !busy) onUpload(file);
          }}
        >
          <div className="upload-icon">
            <FileSpreadsheet size={26} />
          </div>
          <div>
            <h2>
              {summary.has_demand
                ? "Keep your demand up to date"
                : "Start with your demand report"}
            </h2>
            <p>
              Drop a CSV here or choose a file. One hour column, seven weekdays.
            </p>
            <div className="upload-actions">
              <button
                className="button primary"
                disabled={busy}
                onClick={() => input.current?.click()}
              >
                <Upload size={16} />
                {busy ? "Please wait…" : "Upload CSV"}
              </button>
              <button
                className="text-button"
                disabled={busy}
                onClick={onSample}
              >
                Use sample data
              </button>
            </div>
            <small>
              UTF-8 CSV · up to 1 MB · replaces demand, keeps your roster
            </small>
          </div>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            aria-label="Upload demand CSV"
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(file);
              event.target.value = "";
            }}
          />
        </section>
        <form className="target-card" onSubmit={updateTarget}>
          <span className="eyebrow">STAFFING TARGET</span>
          <label htmlFor="staffing-target">Transactions per staff-hour</label>
          <div className="target-input">
            <input
              id="staffing-target"
              type="number"
              required
              min="1"
              max="1000"
              step="1"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            />
            <button
              className="button secondary"
              disabled={
                busy || Number(target) === schedule.transactions_per_staff_hour
              }
            >
              Apply
            </button>
          </div>
          <p>
            This is an adjustable planning assumption. Divide transactions by
            this target and round up, with at least one person per open hour.
          </p>
        </form>
      </div>
      <section className="panel">
        <div className="panel-toolbar">
          <div className="toolbar-title">
            <h2>Hourly demand</h2>
            {summary.has_demand && (
              <span className="badge teal">
                <CheckCircle2 size={14} /> {number(summary.total_transactions)}{" "}
                transactions
              </span>
            )}
          </div>
          <div className="segmented" aria-label="Demand view">
            <button
              className={view === "transactions" ? "active" : ""}
              onClick={() => setView("transactions")}
              aria-pressed={view === "transactions"}
            >
              Transactions
            </button>
            <button
              className={view === "staffing" ? "active" : ""}
              onClick={() => setView("staffing")}
              aria-pressed={view === "staffing"}
            >
              Staffing
            </button>
          </div>
        </div>
        <div className="table-scroll">
          <table className="demand-table">
            <thead>
              <tr>
                <th>Hour</th>
                {SHORT_DAYS.map((day) => (
                  <th key={day}>{day}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((hour) => (
                <tr key={hour}>
                  <th scope="row">{time(hour)}</th>
                  {SHORT_DAYS.map((day, index) => {
                    const cell = summary.hourly.find(
                      (item) => item.weekday === index && item.hour === hour,
                    )!;
                    const hasRow = schedule.demand.some(
                      (item) => item.weekday === index && item.hour === hour,
                    );
                    return (
                      <td key={day}>
                        {view === "transactions" ? (
                          <span
                            className={`heat-cell ${hasRow ? "" : "no-data"}`}
                            style={
                              hasRow
                                ? {
                                    backgroundColor: `rgba(113,97,239,${0.06 + (cell.transactions / max) * 0.3})`,
                                  }
                                : undefined
                            }
                          >
                            {hasRow ? number(cell.transactions) : "—"}
                          </span>
                        ) : (
                          <span
                            className={`staffing-cell ${cell.shortage ? "short" : cell.required ? "covered" : "no-data"}`}
                            title={`${cell.assigned} assigned, ${cell.required} required`}
                          >
                            <b>{cell.assigned}</b>
                            <span> / {cell.required}</span>
                            {cell.shortage > 0 && (
                              <small>−{cell.shortage}</small>
                            )}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Weekly total</th>
                {summary.daily.map((day) => (
                  <td key={day.weekday}>
                    {view === "transactions"
                      ? summary.has_demand
                        ? number(day.transactions)
                        : "—"
                      : `${number(day.staff_hours)}h`}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="table-note">
          <Info size={16} />
          <span>
            {view === "transactions"
              ? "Weekday labels determine column order. CSV dates are treated as a reusable weekly demand template."
              : "Assigned / required staff for each hour. Amber cells need more coverage; totals show scheduled staff-hours."}
          </span>
        </div>
      </section>
    </>
  );
}
