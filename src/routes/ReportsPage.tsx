import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { navigate, useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { downloadCsv, toCsv, type CsvCell } from "../app/csv";
import {
  parseReportView,
  reportHref,
  REPORT_IDS,
  type ReportId,
  type ReportView,
} from "../app/reportView";
import { createCatalogStore } from "../data/catalogStore";
import { OFFICES, officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";
import { isVisible, officeLevelForRole } from "../domain/access";
import { ITEM_CATEGORIES, type ItemCategory } from "../domain/item";
import { ConsumptionForecast } from "../components/ConsumptionForecast";
import {
  adjustmentReport,
  auditReport,
  consumptionForecast,
  consumptionReport,
  distributionReport,
  inventoryReport,
  itemStockReport,
  kpis,
  lowStockReport,
  requestReport,
  type ReportFilters,
  type ReportItem,
} from "../domain/reports";
import type { RequestKind, RequestStatus } from "../domain/request";
import { itemLabel } from "../data/itemCatalog";

const TITLES: Record<ReportId, string> = {
  inventory: "Inventory by office",
  "item-stock": "Item-wise stock",
  "low-stock": "Low stock",
  requests: "Request history",
  distribution: "Distribution",
  consumption: "Consumption",
  adjustments: "Adjustments",
  audit: "Audit trail",
};

const STATUSES: RequestStatus[] = [
  "Draft",
  "Submitted",
  "Under Review",
  "Approved",
  "Partially Approved",
  "Awaiting Stock",
  "Ready for Dispatch",
  "Dispatched",
  "Partially Received",
  "Received",
  "Completed",
  "Rejected",
  "Cancelled",
];

interface Table {
  columns: string[];
  rows: CsvCell[][];
  empty: string;
}

export interface ReportsPageProps {
  now?: () => Date;
}

export function ReportsPage({ now = () => new Date() }: ReportsPageProps = {}) {
  const { pathname, search } = useLocation();
  const view = parseReportView(search);
  const params = new URLSearchParams(search);
  const admin = params.get("role") === "admin";
  const context = contextFromLocation(pathname, search);
  const officeId = admin ? "admin" : (context?.officeId ?? "admin");
  const actor = currentActor(officeId);
  const [store] = useState(() => createRequestStore({ now }));

  const level = officeLevelForRole(actor.role);
  const unrestricted = level === "all" || level === "admin";
  const scopedOffice = unrestricted ? view.officeId : actor.officeId;

  const snapshot = store.getSnapshot();
  const items: ReportItem[] = createCatalogStore({ now })
    .list()
    .map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      reorderLevel: item.reorderLevel,
    }));

  const filters: ReportFilters = {
    from: view.from || null,
    to: view.to || null,
    officeId: scopedOffice || null,
    itemId: view.itemId || null,
    category: (view.category as ItemCategory) || null,
    status: (view.status as RequestStatus) || null,
    kind: (view.kind as RequestKind) || null,
  };

  const visibleRequests = snapshot.requests.filter((request) =>
    isVisible(actor, request),
  );
  const summary = kpis(visibleRequests, snapshot.ledger, now());

  function formatDays(value: number | null): string {
    return value === null ? "—" : `${value} d`;
  }

  function percent(value: number | null): string {
    return value === null ? "—" : `${value}%`;
  }

  function table(): Table {
    switch (view.report) {
      case "inventory":
        return {
          columns: [
            "Office",
            "Item",
            "Category",
            "Available",
            "Reserved",
            "Dispatched",
            "Damaged",
            "Reorder",
            "State",
          ],
          rows: inventoryReport(snapshot.balances, items, filters).map((row) => [
            officeName(row.officeId),
            row.name,
            row.category,
            row.available,
            row.reserved,
            row.dispatched,
            row.damaged,
            row.reorderLevel,
            row.low ? "Low" : "OK",
          ]),
          empty: "No stock rows match these filters.",
        };
      case "item-stock": {
        const rows = itemStockReport(snapshot.balances, items, filters);
        const offices = [
          ...new Set(rows.flatMap((row) => Object.keys(row.byOffice))),
        ].sort();
        return {
          columns: ["Item", "Category", "Total available", ...offices.map(officeName)],
          rows: rows.map((row) => [
            row.name,
            row.category,
            row.totalAvailable,
            ...offices.map((office) => row.byOffice[office] ?? 0),
          ]),
          empty: "No items match these filters.",
        };
      }
      case "low-stock":
        return {
          columns: ["Office", "Item", "Available", "Reorder level", "Shortfall"],
          rows: lowStockReport(snapshot.balances, items, filters).map((row) => [
            officeName(row.officeId),
            row.name,
            row.available,
            row.reorderLevel,
            Math.max(0, row.reorderLevel - row.available),
          ]),
          empty: "Nothing is at or below its reorder level.",
        };
      case "requests":
        return {
          columns: [
            "Reference",
            "Kind",
            "Route",
            "Submitted",
            "Status",
            "Processing",
            "Fulfilment",
            "Overdue",
          ],
          rows: requestReport(visibleRequests, now(), filters).map((row) => [
            row.request.reference || "Draft",
            row.request.kind === "branch" ? "Branch" : "Replenishment",
            `${officeName(row.request.fromOfficeId)} → ${officeName(row.request.toOfficeId)}`,
            row.request.submittedAt?.slice(0, 10) ?? "—",
            row.request.status,
            formatDays(row.processingDays),
            formatDays(row.fulfilmentDays),
            row.overdue ? "Yes" : "No",
          ]),
          empty: "No requests match these filters.",
        };
      case "distribution":
        return {
          columns: ["From", "To", "Requests", "Sent", "Received"],
          rows: distributionReport(visibleRequests, filters).map((row) => [
            officeName(row.fromOfficeId),
            officeName(row.toOfficeId),
            row.requests,
            row.sent,
            row.received,
          ]),
          empty: "No dispatch in this range.",
        };
      case "consumption":
        return {
          columns: ["Month", "Office", "Item", "Quantity"],
          rows: consumptionReport(visibleRequests, filters).map((row) => [
            row.month,
            officeName(row.officeId),
            itemLabel(row.itemId),
            row.quantity,
          ]),
          empty: "No received quantities in this range.",
        };
      case "adjustments":
        return {
          columns: ["When", "Office", "Item", "Movement", "Quantity", "Reason"],
          rows: adjustmentReport(snapshot.ledger, filters).map(({ entry }) => [
            entry.at.slice(0, 16).replace("T", " "),
            officeName(entry.officeId),
            itemLabel(entry.itemId),
            entry.kind,
            entry.quantity,
            entry.reason ?? "—",
          ]),
          empty: "No adjustments or releases in this range.",
        };
      case "audit":
        return {
          columns: ["When", "Reference", "Actor", "Office", "Action", "Reason"],
          rows: auditReport(visibleRequests, filters).map(({ reference, event }) => [
            event.at.slice(0, 16).replace("T", " "),
            reference,
            event.actorId,
            officeName(event.officeId),
            event.action,
            event.reason ?? "—",
          ]),
          empty: "No events in this range.",
        };
    }
  }

  const current = table();

  function patch(next: Partial<ReportView>): void {
    navigate(reportHref(view, next));
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Reports</h1>
          <p>
            {unrestricted ? "All offices" : officeName(actor.officeId)} · synthetic data ·
            on time target 7 days
          </p>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="btn"
            onClick={() =>
              downloadCsv(`${view.report}.csv`, toCsv(current.columns, current.rows))
            }
          >
            Download CSV
          </button>
          <button type="button" className="btn" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </header>

      <ul className="indicator-grid report-kpis">
        <li className="indicator-card">
          <span className="indicator-label">Avg processing</span>
          <span className="indicator-value">
            {formatDays(summary.averageProcessingDays)}
          </span>
        </li>
        <li className="indicator-card">
          <span className="indicator-label">Avg fulfilment</span>
          <span className="indicator-value">
            {formatDays(summary.averageFulfilmentDays)}
          </span>
        </li>
        <li className="indicator-card">
          <span className="indicator-label">Fulfilled in full</span>
          <span className="indicator-value">{percent(summary.fulfilledInFullPct)}</span>
        </li>
        <li className="indicator-card">
          <span className="indicator-label">On time</span>
          <span className="indicator-value">{percent(summary.onTimePct)}</span>
        </li>
        <li className="indicator-card">
          <span className="indicator-label">Pending</span>
          <span className="indicator-value">{summary.pendingCount}</span>
        </li>
        <li className="indicator-card">
          <span className="indicator-label">Overdue</span>
          <span className="indicator-value">{summary.overdueCount}</span>
        </li>
      </ul>

      <section className="panel">
        <nav className="report-tabs" aria-label="Reports">
          {REPORT_IDS.map((id) => (
            <Link
              key={id}
              to={reportHref(view, { report: id })}
              aria-current={view.report === id ? "page" : undefined}
            >
              {TITLES[id]}
            </Link>
          ))}
        </nav>

        <div className="filter-bar report-filters">
          <label className="filter-field">
            From
            <input
              type="date"
              value={view.from}
              onChange={(event) => patch({ from: event.target.value })}
            />
          </label>
          <label className="filter-field">
            To
            <input
              type="date"
              value={view.to}
              onChange={(event) => patch({ to: event.target.value })}
            />
          </label>
          <label className="filter-field">
            Office
            <select
              value={view.officeId}
              onChange={(event) => patch({ officeId: event.target.value })}
            >
              <option value="">
                {unrestricted ? "All offices" : officeName(actor.officeId)}
              </option>
              {!unrestricted && (
                <option value={actor.officeId}>{officeName(actor.officeId)}</option>
              )}
              {unrestricted &&
                OFFICES.map((office) => (
                  <option key={office.id} value={office.id}>
                    {office.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="filter-field">
            Item
            <select
              value={view.itemId}
              onChange={(event) => patch({ itemId: event.target.value })}
            >
              <option value="">All items</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            Category
            <select
              value={view.category}
              onChange={(event) => patch({ category: event.target.value })}
            >
              <option value="">All categories</option>
              {ITEM_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            Status
            <select
              value={view.status}
              onChange={(event) => patch({ status: event.target.value })}
            >
              <option value="">Any status</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            Kind
            <select
              value={view.kind}
              onChange={(event) => patch({ kind: event.target.value })}
            >
              <option value="">Both kinds</option>
              <option value="branch">Branch</option>
              <option value="replenishment">Replenishment</option>
            </select>
          </label>
        </div>

        <h2>{TITLES[view.report]}</h2>
        {current.rows.length === 0 ? (
          <p className="empty-state">{current.empty}</p>
        ) : (
          <div className="table-scroll">
            <table className="transactions-table" aria-label={TITLES[view.report]}>
              <thead>
                <tr>
                  {current.columns.map((column) => (
                    <th key={column} scope="col">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {current.rows.map((row, index) => (
                  <tr key={index}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {view.report === "consumption" && current.rows.length > 0 && (
          <ConsumptionForecast rows={consumptionForecast(visibleRequests, filters)} />
        )}
        <p className="empty-state">
          <Link to="/">Back to dashboard</Link>
        </p>
      </section>
    </main>
  );
}
