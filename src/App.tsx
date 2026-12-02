import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CircleHelp,
  Clock3,
  FileSpreadsheet,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { json, request } from "./api";
import { Empty, ErrorMessage, Modal } from "./components";
import { Roster } from "./Roster";
import { AutoScheduler } from "./AutoScheduler";
import { Team } from "./Team";
import { Demand } from "./Demand";
import { Insights } from "./Insights";
import { Settings } from "./Settings";
import {
  DAYS,
  number,
  time,
  type Assignment,
  type Page,
  type Schedule,
  type ScheduleInfo,
  type Shift,
  type Staff,
} from "./types";

type Editor =
  | { kind: "staff"; value?: Staff }
  | { kind: "shift"; value?: Shift }
  | { kind: "assignment"; person?: string; day?: number; value?: Assignment }
  | { kind: "schedule" };
type Confirmation = {
  title: string;
  message: string;
  label: string;
  action: () => Promise<boolean>;
};
const NAV = [
  { id: "roster", label: "Weekly schedule", icon: CalendarDays },
  { id: "team", label: "Team members", icon: Users },
  { id: "demand", label: "Demand & coverage", icon: FileSpreadsheet },
  { id: "insights", label: "Weekly insights", icon: LayoutDashboard },
  { id: "settings", label: "Schedule settings", icon: Settings2 },
] as const;

function rememberedSchedule() {
  try {
    return localStorage.getItem("shiftplan.schedule");
  } catch {
    return null;
  }
}

export default function App() {
  const [schedules, setSchedules] = useState<ScheduleInfo[]>([]);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [page, setPage] = useState<Page>("roster");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [sidebar, setSidebar] = useState(false);
  const [help, setHelp] = useState(false);
  const loadVersion = useRef(0);

  useEffect(() => {
    void bootstrap();
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timeout);
  }, [toast]);

  function remember(id: string) {
    try {
      localStorage.setItem("shiftplan.schedule", id);
    } catch {
      /* The server remains the source of truth. */
    }
  }
  async function bootstrap() {
    setLoading(true);
    setError("");
    try {
      const list = await request<ScheduleInfo[]>("/schedules");
      setSchedules(list);
      const selected =
        list.find((item) => item.id === rememberedSchedule()) || list[0];
      if (selected) {
        setSchedule(await request<Schedule>(`/schedules/${selected.id}`));
        remember(selected.id);
      } else setSchedule(null);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setLoading(false);
    }
  }
  async function selectSchedule(id: string) {
    const version = ++loadVersion.current;
    setLoading(true);
    setError("");
    try {
      const next = await request<Schedule>(`/schedules/${id}`);
      if (version === loadVersion.current) {
        setSchedule(next);
        remember(id);
      }
    } catch (error) {
      if (version === loadVersion.current) setError((error as Error).message);
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }

  async function mutate(
    path: string,
    options: RequestInit,
    message: string,
  ): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setToast("");
    setError("");
    setFormError("");
    try {
      const next = await request<Schedule>(path, options);
      setSchedule(next);
      remember(next.id);
      setSchedules((list) =>
        list.some((item) => item.id === next.id)
          ? list.map((item) => (item.id === next.id ? next : item))
          : [...list, next],
      );
      setToast(message);
      return true;
    } catch (error) {
      if (editor) setFormError((error as Error).message);
      else setError((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function openEditor(next: Editor) {
    setFormError("");
    setEditor(next);
  }
  function closeEditor() {
    if (!busy) {
      setEditor(null);
      setFormError("");
    }
  }
  function go(next: Page) {
    setPage(next);
    setSidebar(false);
    setError("");
  }
  const base = schedule ? `/schedules/${schedule.id}` : "";

  async function saveEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    let ok = false;
    const text = (key: string) => String(data.get(key) ?? "").trim();
    if (editor?.kind === "schedule") {
      ok = await mutate(
        "/schedules",
        json("POST", { name: text("name") }),
        "New schedule created",
      );
      if (ok) setPage("roster");
    } else if (editor?.kind === "staff") {
      ok = await mutate(
        `${base}/staff${editor.value ? "/" + editor.value.id : ""}`,
        json(editor.value ? "PUT" : "POST", {
          name: text("name"),
          max_hours: Number(text("max_hours")),
        }),
        "Team member saved",
      );
    } else if (editor?.kind === "shift") {
      ok = await mutate(
        `${base}/shifts${editor.value ? "/" + editor.value.id : ""}`,
        json(editor.value ? "PUT" : "POST", {
          name: text("name"),
          start_hour: Number(text("start_hour")),
          end_hour: Number(text("end_hour")),
          color: text("color"),
        }),
        "Shift definition saved",
      );
    } else if (editor?.kind === "assignment") {
      ok = await mutate(
        `${base}/assignments${editor.value ? "/" + editor.value.id : ""}`,
        json(editor.value ? "PUT" : "POST", {
          staff_id: text("staff_id"),
          shift_id: text("shift_id"),
          weekday: Number(text("weekday")),
        }),
        editor.value ? "Assignment updated" : "Shift assigned",
      );
    }
    if (ok) setEditor(null);
  }

  async function upload(file: File) {
    if (file.size > 1_048_576) {
      setError("CSV uploads must be smaller than 1 MB.");
      return;
    }
    const data = new FormData();
    data.append("file", file);
    await mutate(
      `${base}/demand`,
      { method: "POST", body: data },
      "Demand imported. Coverage has been updated.",
    );
  }

  async function removeSchedule(): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      await request(`${base}`, { method: "DELETE" });
      const list = await request<ScheduleInfo[]>("/schedules");
      setSchedules(list);
      if (list.length) {
        const next = await request<Schedule>(`/schedules/${list[0].id}`);
        setSchedule(next);
        remember(next.id);
      } else {
        setSchedule(null);
        remember("");
      }
      setPage("roster");
      setToast("Schedule deleted");
      return true;
    } catch (error) {
      setError((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const editorTitle =
    editor?.kind === "schedule"
      ? "Create a schedule"
      : editor?.kind === "assignment"
        ? editor.value
          ? "Edit assignment"
          : "Assign a shift"
        : editor?.kind === "staff"
          ? editor.value
            ? "Edit team member"
            : "Add team member"
          : editor?.value
            ? "Edit shift definition"
            : "Add shift definition";

  return (
    <div className="app-shell">
      {sidebar && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setSidebar(false)}
        />
      )}
      <aside className={`sidebar ${sidebar ? "open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            go("roster");
          }}
        >
          <span className="brand-mark">
            <span />
            <span />
          </span>
          shiftplan<span className="brand-period">.</span>
        </a>
        <div className="workspace-card">
          <span className="workspace-icon">
            <Clock3 size={20} />
          </span>
          <div>
            <strong>Store workspace</strong>
            <span>Weekly staff planning</span>
          </div>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? "active" : ""}`}
              onClick={() => go(item.id)}
              aria-current={page === item.id ? "page" : undefined}
            >
              <item.icon size={19} />
              <span>{item.label}</span>
              {item.id === "team" && schedule && (
                <span className="nav-count" aria-hidden="true">
                  {schedule.staff.length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="planning-tip">
            <span>
              <Sparkles size={18} /> A little clarity, every day.
            </span>
            <p>Keep your people balanced and your busiest hours covered.</p>
          </div>
          <button className="nav-item" onClick={() => setHelp(true)}>
            <CircleHelp size={19} /> Quick guide
          </button>
          <div className="local-workspace">
            <span className="connection-dot" />
            <span>Local workspace</span>
            <span className="local-tag">DEMO</span>
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              onClick={() => setSidebar(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{NAV.find((item) => item.id === page)?.label}</strong>
          </div>
          <div className="topbar-actions">
            <span className="saved-state">
              {loading ? (
                <>
                  <LoaderCircle size={14} className="spin" /> Loading…
                </>
              ) : busy ? (
                <>
                  <LoaderCircle size={14} className="spin" /> Saving…
                </>
              ) : error || formError ? (
                <>
                  <AlertTriangle size={14} /> Needs attention
                </>
              ) : (
                <>
                  <Check size={14} /> Saved locally
                </>
              )}
            </span>
            <span className="topbar-divider" />
            <span className="profile-avatar" title="Local demo workspace">
              SP
            </span>
          </div>
        </header>
        <main id="main-content">
          <div className="schedule-switcher">
            <div>
              <span className="subtle">CURRENT SCHEDULE</span>
              <label className="select-wrap schedule-select">
                <select
                  aria-label="Current schedule"
                  value={schedule?.id ?? ""}
                  disabled={loading || busy || !schedules.length}
                  onChange={(event) => void selectSchedule(event.target.value)}
                >
                  {!schedules.length && (
                    <option value="">No schedules yet</option>
                  )}
                  {schedules.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              className="text-button"
              disabled={busy || loading}
              onClick={() => openEditor({ kind: "schedule" })}
            >
              <Plus size={16} /> New schedule
            </button>
          </div>
          {error && (
            <div className="page-error">
              <ErrorMessage message={error} />
              <button className="text-button" onClick={() => void bootstrap()}>
                Reload
              </button>
              <button
                className="icon-button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
              >
                <X size={17} />
              </button>
            </div>
          )}
          {loading ? (
            <div className="loading-state" role="status">
              <LoaderCircle className="spin" size={30} />
              <h2>Getting your week ready…</h2>
            </div>
          ) : !schedule ? (
            <section className="panel">
              <Empty
                icon={CalendarDays}
                title="A good week starts with a plan"
                description="Create a schedule, add your team, and bring your weekly roster to life."
                action={
                  <button
                    className="button primary"
                    onClick={() => openEditor({ kind: "schedule" })}
                  >
                    <Plus size={18} /> Create schedule
                  </button>
                }
              />
            </section>
          ) : (
            <>
              {page === "roster" && (
                <Roster
                  schedulerAction={<AutoScheduler key={schedule.id} schedule={schedule} busy={busy} onApplied={setSchedule} />}
                  schedule={schedule}
                  busy={busy}
                  onAssign={(person, day, value) =>
                    openEditor({ kind: "assignment", person, day, value })
                  }
                  onStaff={(value) => openEditor({ kind: "staff", value })}
                  onDemand={() => go("demand")}
                  onSettings={() => go("settings")}
                />
              )}
              {page === "team" && (
                <Team
                  schedule={schedule}
                  busy={busy}
                  onEdit={(value) => openEditor({ kind: "staff", value })}
                  onDelete={(person) =>
                    setConfirmation({
                      title: `Remove ${person.name}?`,
                      message:
                        "This also removes their assignments from this schedule. Demand coverage will be recalculated.",
                      label: "Remove team member",
                      action: () =>
                        mutate(
                          `${base}/staff/${person.id}`,
                          { method: "DELETE" },
                          "Team member removed",
                        ),
                    })
                  }
                />
              )}
              {page === "demand" && (
                <Demand
                  key={schedule.id}
                  schedule={schedule}
                  busy={busy}
                  onUpload={(file) => void upload(file)}
                  onSample={() =>
                    void mutate(
                      `${base}/demand/sample`,
                      { method: "POST" },
                      "Sample demand loaded",
                    )
                  }
                  onTarget={(value) =>
                    void mutate(
                      base,
                      json("PUT", {
                        name: schedule.name,
                        transactions_per_staff_hour: value,
                      }),
                      "Staffing target updated",
                    )
                  }
                />
              )}
              {page === "insights" && <Insights schedule={schedule} />}
              {page === "settings" && (
                <Settings
                  key={`${schedule.id}-${schedule.name}-${schedule.transactions_per_staff_hour}`}
                  schedule={schedule}
                  busy={busy}
                  onShift={(value) => openEditor({ kind: "shift", value })}
                  onSave={(name, target) =>
                    void mutate(
                      base,
                      json("PUT", {
                        name,
                        transactions_per_staff_hour: target,
                      }),
                      "Schedule settings saved",
                    )
                  }
                  onDeleteShift={(shift) =>
                    setConfirmation({
                      title: `Delete ${shift.name}?`,
                      message:
                        "All assignments using this shift will also be removed. Coverage will be recalculated.",
                      label: "Delete shift",
                      action: () =>
                        mutate(
                          `${base}/shifts/${shift.id}`,
                          { method: "DELETE" },
                          "Shift deleted",
                        ),
                    })
                  }
                  onClear={() =>
                    setConfirmation({
                      title: "Clear the weekly roster?",
                      message:
                        "This removes every assignment. Your team, shift definitions, and demand will be kept.",
                      label: "Clear roster",
                      action: () =>
                        mutate(
                          `${base}/assignments`,
                          { method: "DELETE" },
                          "Roster cleared",
                        ),
                    })
                  }
                  onDeleteSchedule={() =>
                    setConfirmation({
                      title: "Delete this schedule?",
                      message: `“${schedule.name}” and its team, demand, shifts, and assignments will be permanently removed.`,
                      label: "Delete schedule",
                      action: removeSchedule,
                    })
                  }
                />
              )}
            </>
          )}
          <footer className="app-footer">
            <span>Made for better weeks.</span>
            <span>Shiftplan · Staff scheduling</span>
          </footer>
        </main>
      </div>
      {editor && (
        <Modal
          title={editorTitle}
          fallbackFocusId={
            editor.kind === "assignment" && editor.value
              ? `assign-${editor.value.staff_id}-${editor.value.weekday}`
              : undefined
          }
          description={
            editor.kind === "assignment"
              ? "Weekly limits and overlapping shifts are checked before saving."
              : editor.kind === "schedule"
                ? "Start with morning and evening shifts. Add a team and demand next."
                : undefined
          }
          onClose={closeEditor}
        >
          <form onSubmit={saveEditor}>
            {formError && <ErrorMessage message={formError} />}
            {editor.kind === "schedule" && (
              <label>
                Schedule name
                <input
                  name="name"
                  placeholder="e.g. Downtown store · Week 1"
                  required
                  maxLength={80}
                  autoFocus
                />
              </label>
            )}
            {editor.kind === "staff" && (
              <>
                <label>
                  Full name
                  <input
                    name="name"
                    defaultValue={editor.value?.name}
                    placeholder="e.g. Alex Morgan"
                    required
                    maxLength={80}
                    autoFocus
                  />
                </label>
                <label>
                  Maximum hours per week
                  <input
                    name="max_hours"
                    type="number"
                    min="0"
                    max="168"
                    step="0.5"
                    defaultValue={editor.value?.max_hours ?? 40}
                    required
                  />
                  <small>
                    A limit, not a guaranteed number of working hours. Use 0 to
                    keep someone off the roster.
                  </small>
                </label>
              </>
            )}
            {editor.kind === "shift" && (
              <>
                <label>
                  Shift name
                  <input
                    name="name"
                    defaultValue={editor.value?.name}
                    placeholder="e.g. Morning"
                    required
                    maxLength={40}
                    autoFocus
                  />
                </label>
                <div className="form-columns">
                  <label>
                    Start time
                    <span className="select-wrap">
                      <select
                        name="start_hour"
                        aria-label="Start time"
                        defaultValue={editor.value?.start_hour ?? 7}
                      >
                        {Array.from({ length: 24 }, (_, hour) => (
                          <option key={hour} value={hour}>
                            {time(hour)}
                          </option>
                        ))}
                      </select>
                    </span>
                  </label>
                  <label>
                    End time
                    <span className="select-wrap">
                      <select
                        name="end_hour"
                        aria-label="End time"
                        defaultValue={editor.value?.end_hour ?? 15}
                      >
                        {Array.from(
                          { length: 24 },
                          (_, index) => index + 1,
                        ).map((hour) => (
                          <option key={hour} value={hour}>
                            {time(hour)}
                          </option>
                        ))}
                      </select>
                    </span>
                  </label>
                </div>
                <label>
                  Color
                  <span className="select-wrap">
                    <select
                      name="color"
                      aria-label="Color"
                      defaultValue={editor.value?.color ?? "violet"}
                    >
                      <option value="violet">Violet</option>
                      <option value="teal">Teal</option>
                      <option value="blue">Blue</option>
                      <option value="amber">Amber</option>
                    </select>
                  </span>
                </label>
                <p className="form-hint">
                  Changing hours updates existing assignments. Changes that
                  exceed limits or create overlaps are rejected.
                </p>
              </>
            )}
            {editor.kind === "assignment" && schedule && (
              <>
                <label>
                  Team member
                  <span className="select-wrap">
                    <select
                      name="staff_id"
                      aria-label="Team member"
                      required
                      defaultValue={
                        editor.value?.staff_id ??
                        editor.person ??
                        schedule.staff[0]?.id
                      }
                    >
                      {schedule.staff.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name} ·{" "}
                          {number(
                            schedule.summary.per_staff.find(
                              (item) => item.staff_id === person.id,
                            )!.hours,
                          )}
                          /{number(person.max_hours)}h
                        </option>
                      ))}
                    </select>
                  </span>
                </label>
                <label>
                  Day
                  <span className="select-wrap">
                    <select
                      name="weekday"
                      aria-label="Day"
                      defaultValue={editor.value?.weekday ?? editor.day ?? 0}
                    >
                      {DAYS.map((day, index) => (
                        <option key={day} value={index}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </span>
                </label>
                <label>
                  Shift
                  <span className="select-wrap">
                    <select
                      name="shift_id"
                      aria-label="Shift"
                      required
                      defaultValue={
                        editor.value?.shift_id ?? schedule.shifts[0]?.id
                      }
                    >
                      {schedule.shifts.map((shift) => (
                        <option key={shift.id} value={shift.id}>
                          {shift.name} · {time(shift.start_hour)}–
                          {time(shift.end_hour)} ·{" "}
                          {shift.end_hour - shift.start_hour}h
                        </option>
                      ))}
                    </select>
                  </span>
                </label>
              </>
            )}
            <div className="modal-footer">
              {editor.kind === "assignment" && editor.value && (
                <button
                  type="button"
                  className="button danger-quiet"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      editor.value &&
                      (await mutate(
                        `${base}/assignments/${editor.value.id}`,
                        { method: "DELETE" },
                        "Assignment removed",
                      ))
                    )
                      setEditor(null);
                  }}
                >
                  <Trash2 size={16} /> Remove
                </button>
              )}
              <div className="modal-footer-right">
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={closeEditor}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button primary"
                  disabled={busy}
                >
                  {busy ? <LoaderCircle size={17} className="spin" /> : null}
                  {busy
                    ? "Saving…"
                    : editor.kind === "assignment"
                      ? "Save assignment"
                      : editor.kind === "schedule"
                        ? "Create schedule"
                        : "Save changes"}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}
      {confirmation && (
        <Modal
          title={confirmation.title}
          description={confirmation.message}
          onClose={() => {
            if (!busy) setConfirmation(null);
          }}
        >
          {error && <ErrorMessage message={error} />}
          <div className="modal-footer">
            <div className="modal-footer-right">
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => setConfirmation(null)}
              >
                Cancel
              </button>
              <button
                className="button danger"
                disabled={busy}
                onClick={async () => {
                  if (await confirmation.action()) setConfirmation(null);
                }}
              >
                {busy ? "Please wait…" : confirmation.label}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {help && (
        <Modal
          title="A clearer week, in a few steps"
          onClose={() => setHelp(false)}
        >
          <ol className="guide-list">
            <li>
              <strong>Meet your team.</strong> Add people and set their maximum
              weekly hours.
            </li>
            <li>
              <strong>Bring in demand.</strong> Upload a transaction CSV or try
              the sample report.
            </li>
            <li>
              <strong>Plan the week.</strong> Click a day-off cell to assign a
              shift. Click an existing shift to edit, reassign, or remove it.
            </li>
            <li>
              <strong>Check the balance.</strong> Review coverage and workload
              in Weekly insights. Your changes are saved to this local
              workspace.
            </li>
          </ol>
          <div className="modal-footer">
            <button className="button primary" onClick={() => setHelp(false)}>
              Got it
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={19} />
          <span>{toast}</span>
          <button
            className="icon-button"
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
