import { officeName } from "../data/offices";
import type { RequestEvent, StockRequest } from "../domain/request";

const ACTION_LABELS: Record<RequestEvent["action"], string> = {
  created: "Created",
  edited: "Edited",
  discarded: "Discarded",
  submitted: "Submitted",
  review_started: "Review started",
  decided: "Decided",
  amended: "Amended",
  reservation_changed: "Reservation changed",
  dispatch_prepared: "Dispatch prepared",
  dispatch_preparation_cancelled: "Dispatch preparation cancelled",
  dispatch_confirmed: "Dispatched",
  receipt_confirmed: "Receipt confirmed",
  discrepancy_recorded: "Discrepancy recorded",
  discrepancy_resolved: "Discrepancy resolved",
  cancelled: "Cancelled",
  completed: "Completed",
};

function timestamp(value: string): string {
  return `${value.slice(0, 16).replace("T", " ")} UTC`;
}

/** Timeline in the event order the store appends; append-only by contract. */
export function RequestTimeline({ request }: { request: StockRequest }) {
  if (request.events.length === 0) {
    return <p className="empty-state">No events recorded yet.</p>;
  }

  return (
    <ol className="timeline" aria-label="Request timeline">
      {request.events.map((event) => (
        <li key={event.id}>
          <p>
            <strong>{ACTION_LABELS[event.action]}</strong> · {timestamp(event.at)} ·{" "}
            {officeName(event.officeId)}
            {event.fromStatus !== null || event.toStatus !== null
              ? ` · ${event.fromStatus ?? "—"} → ${event.toStatus ?? "—"}`
              : ""}
          </p>
          <p className="empty-state">By {event.actorId}</p>
          {event.changes.length > 0 && (
            <p className="empty-state">
              {event.changes
                .map(
                  (change) =>
                    `${change.lineId} ${change.field}: ${change.from} → ${change.to}`,
                )
                .join(" · ")}
            </p>
          )}
          {event.reason !== null && <p>Reason: {event.reason}</p>}
        </li>
      ))}
    </ol>
  );
}
