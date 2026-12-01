export type Color = "violet" | "teal" | "blue" | "amber";
export type Staff = { id: string; name: string; max_hours: number };
export type Shift = {
  id: string;
  name: string;
  start_hour: number;
  end_hour: number;
  color: Color;
};
export type Assignment = {
  id: string;
  staff_id: string;
  shift_id: string;
  weekday: number;
};
export type Cell = {
  weekday: number;
  hour: number;
  transactions: number;
  required: number;
  assigned: number;
  shortage: number;
  transactions_per_staff_hour: number | null;
};
export type Daily = {
  weekday: number;
  transactions: number;
  staff_hours: number;
  required_staff_hours: number;
  shortage_hours: number;
  coverage: number | null;
  assignments: number;
};
export type StaffSummary = {
  staff_id: string;
  hours: number;
  max_hours: number;
  utilization: number;
};
export type Summary = {
  has_demand: boolean;
  total_transactions: number;
  staff_hours: number;
  weekly_capacity: number;
  required_staff_hours: number;
  shortage_hours: number;
  coverage: number | null;
  overall_ratio: number | null;
  mean_staffed_cell_ratio: number | null;
  per_staff: StaffSummary[];
  daily: Daily[];
  hourly: Cell[];
};
export type ScheduleInfo = {
  id: string;
  name: string;
  transactions_per_staff_hour: number;
};
export type Schedule = ScheduleInfo & {
  staff: Staff[];
  shifts: Shift[];
  assignments: Assignment[];
  demand: { weekday: number; hour: number; transactions: number }[];
  summary: Summary;
};
export type Page = "roster" | "team" | "demand" | "insights" | "settings";
export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const time = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
export const number = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value);
export const percent = (value: number | null) =>
  value === null ? "—" : `${Math.round(value * 100)}%`;
