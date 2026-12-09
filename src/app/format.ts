import { isoDate } from "./dashboardFilters";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

// One local convention for the whole screen: YYYY-MM-DD HH:mm.
export function formatLocalDateTime(iso: string): string {
  const date = new Date(iso);
  return `${isoDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatLocalTime(iso: string): string {
  const date = new Date(iso);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
