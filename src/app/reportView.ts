// URL state for the reports screen, same pattern as the dashboard filters.

export const REPORT_IDS = [
  "inventory",
  "item-stock",
  "low-stock",
  "requests",
  "distribution",
  "consumption",
  "adjustments",
  "audit",
] as const;

export type ReportId = (typeof REPORT_IDS)[number];

export interface ReportView {
  report: ReportId;
  role: string;
  from: string;
  to: string;
  officeId: string;
  itemId: string;
  category: string;
  status: string;
  kind: string;
}

export function parseReportView(search: string): ReportView {
  const params = new URLSearchParams(search);
  const report = params.get("report");
  return {
    report: (REPORT_IDS as readonly string[]).includes(report ?? "")
      ? (report as ReportId)
      : "inventory",
    role: params.get("role") ?? "",
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    officeId: params.get("office") ?? "",
    itemId: params.get("item") ?? "",
    category: params.get("category") ?? "",
    status: params.get("status") ?? "",
    kind: params.get("kind") ?? "",
  };
}

export function reportHref(view: ReportView, patch: Partial<ReportView>): string {
  const next: ReportView = { ...view, ...patch };
  const params = new URLSearchParams();
  if (next.report !== "inventory") params.set("report", next.report);
  const keys: Array<[keyof ReportView, string]> = [
    ["role", "role"],
    ["from", "from"],
    ["to", "to"],
    ["officeId", "office"],
    ["itemId", "item"],
    ["category", "category"],
    ["status", "status"],
    ["kind", "kind"],
  ];
  for (const [field, param] of keys) {
    const value = next[field];
    if (value !== "") params.set(param, value);
  }
  const query = params.toString();
  return query === "" ? "/reports" : `/reports?${query}`;
}
