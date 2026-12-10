import type { RequestStatus } from "../domain/request";

const TONES: Record<RequestStatus, string> = {
  Draft: "neutral",
  Submitted: "info",
  "Under Review": "info",
  Approved: "success",
  "Partially Approved": "success",
  "Awaiting Stock": "warning",
  "Ready for Dispatch": "info",
  Dispatched: "info",
  "Partially Received": "warning",
  Received: "success",
  Completed: "success",
  Rejected: "danger",
  Cancelled: "danger",
};

export function StatusPill({ status }: { status: RequestStatus }) {
  return (
    <span className={`status-pill status-pill-${TONES[status]}`}>{status}</span>
  );
}
