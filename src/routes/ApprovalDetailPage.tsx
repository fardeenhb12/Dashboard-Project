import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { RequestTimeline } from "../components/RequestTimeline";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";
import { StatusPill } from "../components/StatusPill";
import { itemLabel } from "../data/itemCatalog";
import { canPerform } from "../domain/access";
import type { CommandError, StockRequest } from "../domain/request";

export interface ApprovalDetailPageProps {
  requestId: string;
  now?: () => Date;
}

const AMENDABLE: StockRequest["status"][] = [
  "Approved",
  "Partially Approved",
  "Awaiting Stock",
  "Ready for Dispatch",
];

function messageForError(code: CommandError): string {
  switch (code) {
    case "reason_required":
      return "A reason is required for every reduction.";
    case "approval_exceeds_request":
      return "Approved quantity cannot exceed what was requested.";
    case "insufficient_stock":
      return "Not enough stock at this office. Reduce the quantity or ask for the exception grant.";
    case "stale_version":
      return "Someone else changed this request. Reload and try again.";
    case "self_approval":
      return "You cannot decide your own request.";
    case "quantity_out_of_range":
      return "Approved quantities must be whole numbers of 0 or more.";
    default:
      return "The decision could not be saved.";
  }
}

function shortfallLabel(request: StockRequest): string | null {
  const lines = request.lines.filter(
    (line) => line.approvedQuantity < line.requestedQuantity,
  );
  if (lines.length === 0) return null;
  return lines
    .map(
      (line) =>
        `${line.requestedQuantity} requested, ${line.approvedQuantity} approved — ${
          line.requestedQuantity - line.approvedQuantity
        } short${line.decisionReason ? `: ${line.decisionReason}` : ""}`,
    )
    .join(" · ");
}

export function ApprovalDetailPage({
  requestId,
  now = () => new Date(),
}: ApprovalDetailPageProps) {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const officeId = context?.officeId ?? "zone-north";
  const actor = currentActor(officeId);
  const [store] = useState(() => createRequestStore({ now }));

  const initial = store.getVisibleRequest(actor, requestId);
  const [request, setRequest] = useState<StockRequest | null>(initial);
  const [approved, setApproved] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (initial?.lines ?? []).map((line) => [
        line.id,
        String(initial?.decidedAt ? line.approvedQuantity : line.requestedQuantity),
      ]),
    ),
  );
  const [reasons, setReasons] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (initial?.lines ?? []).map((line) => [line.id, line.decisionReason ?? ""]),
    ),
  );
  const [comment, setComment] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function sync(next: StockRequest) {
    setRequest(next);
    setApproved((current) => {
      const updated: Record<string, string> = { ...current };
      for (const line of next.lines) {
        if (updated[line.id] === undefined)
          updated[line.id] = String(line.approvedQuantity);
      }
      return updated;
    });
    setReasons((current) => {
      const updated: Record<string, string> = {};
      for (const line of next.lines) {
        updated[line.id] = current[line.id] ?? line.decisionReason ?? "";
      }
      return updated;
    });
  }

  const balances = request ? store.listBalances(request.toOfficeId) : [];

  if (request === null) {
    return (
      <main className="page-shell">
        <header className="dashboard-header">
          <h1>Request not found</h1>
        </header>
        <section className="panel">
          <p className="empty-state">
            This request is not visible to {officeName(officeId)}.
          </p>
          <Link className="btn" to="/approvals">
            Back to queue
          </Link>
        </section>
      </main>
    );
  }

  const deciding = request.status === "Submitted" || request.status === "Under Review";
  const amending = AMENDABLE.includes(request.status);
  const mayDecide = canPerform(actor.role, "decide");
  const mayReserve = canPerform(actor.role, "reserveOrReleaseStock");
  const mayDispatch = canPerform(actor.role, "prepareOrConfirmDispatch");
  const mayCancel = canPerform(actor.role, "cancelBeforeDispatch");
  const mayRaiseReplenishment = canPerform(actor.role, "createReplenishmentRequest");

  function lineInputs() {
    return request!.lines.map((line) => ({
      lineId: line.id,
      approvedQuantity: Number(approved[line.id] ?? line.requestedQuantity),
      reason: (reasons[line.id] ?? "").trim(),
    }));
  }

  function record() {
    const result = store.decide(actor, request!.id, lineInputs(), {
      comment: comment.trim() === "" ? undefined : comment.trim(),
      expectedVersion: request!.version,
    });
    if (!result.ok) {
      setError(messageForError(result.code));
      setMessage(null);
      return;
    }
    sync(result.data);
    setError(null);
    setMessage(`Decision recorded: ${result.data.status}.`);
  }

  function amend() {
    const result = store.amend(
      actor,
      request!.id,
      lineInputs().map((line) => ({
        lineId: line.lineId,
        approvedQuantity: line.approvedQuantity,
        reason: line.reason,
      })),
      request!.version,
    );
    if (!result.ok) {
      setError(messageForError(result.code));
      setMessage(null);
      return;
    }
    sync(result.data);
    setError(null);
    setMessage(`Request amended: ${result.data.status}.`);
  }

  function reserveAvailable() {
    const result = store.reserveAvailable(actor, request!.id, request!.version);
    if (!result.ok) {
      setError(messageForError(result.code));
      setMessage(null);
      return;
    }
    sync(result.data);
    setError(null);
    setMessage(`Reserved what was available: ${result.data.status}.`);
  }

  function cancelRequest() {
    const result = store.cancel(actor, request!.id, cancelReason, request!.version);
    if (!result.ok) {
      setError(messageForError(result.code));
      setMessage(null);
      return;
    }
    sync(result.data);
    setError(null);
    setMessage(`Request cancelled: ${result.data.status}.`);
  }

  function prepareDispatch() {
    const result = store.prepareDispatch(actor, request!.id, request!.version);
    if (!result.ok) {
      setError(messageForError(result.code));
      setMessage(null);
      return;
    }
    sync(result.data);
    setError(null);
    setMessage("Dispatch prepared: Ready for Dispatch.");
  }

  function cancelPreparation() {
    const result = store.cancelPreparation(actor, request!.id, request!.version);
    if (!result.ok) {
      setError(messageForError(result.code));
      setMessage(null);
      return;
    }
    sync(result.data);
    setError(null);
    setMessage(`Preparation cancelled: ${result.data.status}.`);
  }

  function confirmDispatch() {
    const result = store.confirmDispatch(actor, request!.id, request!.version);
    if (!result.ok) {
      setError(messageForError(result.code));
      setMessage(null);
      return;
    }
    sync(result.data);
    setError(null);
    setMessage(`Dispatch confirmed: ${result.data.status}.`);
  }

  function startReview() {
    const result = store.startReview(actor, request!.id, request!.version);
    if (!result.ok) {
      setError(messageForError(result.code));
      return;
    }
    sync(result.data);
    setError(null);
    setMessage("Review started.");
  }

  const shortfall = shortfallLabel(request);

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>{request.reference || "Draft request"}</h1>
          <p>
            {officeName(request.fromOfficeId)} → {officeName(request.toOfficeId)} ·{" "}
            <StatusPill status={request.status} /> · synthetic data
          </p>
        </div>
        <Link className="btn" to="/approvals">
          Back to queue
        </Link>
      </header>

      <section className="panel">
        <p>{request.justification}</p>
        {shortfall !== null && <p className="empty-state">{shortfall}</p>}

        <div className="table-scroll">
          <table className="transactions-table" aria-label="Request lines">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col" className="num">
                  Requested
                </th>
                <th scope="col" className="num">
                  Available
                </th>
                <th scope="col" className="num">
                  Reserved
                </th>
                <th scope="col" className="num">
                  Approve
                </th>
                <th scope="col">Reason</th>
              </tr>
            </thead>
            <tbody>
              {request.lines.map((line) => {
                const balance = balances.find((row) => row.itemId === line.itemId);
                return (
                  <tr key={line.id}>
                    <td>{itemLabel(line.itemId)}</td>
                    <td className="num">{line.requestedQuantity}</td>
                    <td className="num">{balance?.available ?? 0}</td>
                    <td className="num">{line.reservedQuantity}</td>
                    <td className="num">
                      <input
                        type="number"
                        min={0}
                        max={line.requestedQuantity}
                        step={1}
                        aria-label={`Approve ${itemLabel(line.itemId)}`}
                        value={approved[line.id] ?? ""}
                        onChange={(event) =>
                          setApproved((current) => ({
                            ...current,
                            [line.id]: event.target.value,
                          }))
                        }
                        disabled={!deciding && !amending}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        aria-label={`Reason for ${itemLabel(line.itemId)}`}
                        value={reasons[line.id] ?? ""}
                        onChange={(event) =>
                          setReasons((current) => ({
                            ...current,
                            [line.id]: event.target.value,
                          }))
                        }
                        disabled={!deciding && !amending}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {(deciding || amending) && (
          <div className="filter-field">
            <label htmlFor="decision-comment">Comment</label>
            <textarea
              id="decision-comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </div>
        )}

        {mayDecide && deciding && (
          <div className="button-row">
            {request.status === "Submitted" && (
              <button type="button" className="btn" onClick={startReview}>
                Start review
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={record}>
              Record decision
            </button>
          </div>
        )}
        {mayDispatch &&
          (request.status === "Approved" || request.status === "Partially Approved") && (
            <div className="button-row">
              <button type="button" className="btn btn-primary" onClick={prepareDispatch}>
                Prepare dispatch
              </button>
            </div>
          )}
        {mayDispatch && request.status === "Ready for Dispatch" && (
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={confirmDispatch}>
              Confirm dispatch
            </button>
            <button type="button" className="btn" onClick={cancelPreparation}>
              Cancel preparation
            </button>
          </div>
        )}
        {mayRaiseReplenishment &&
          request.kind === "branch" &&
          request.status === "Partially Approved" && (
            <p>
              <Link
                className="btn"
                to={`/requests/new?kind=replenishment&linkedTo=${request.id}&role=zone&office=${request.toOfficeId}`}
              >
                Request shortfall from Admin
              </Link>
            </p>
          )}
        {["Dispatched", "Partially Received", "Received"].includes(request.status) && (
          <p>
            <Link
              className="btn"
              to={`/receipts/${request.id}?role=${
                request.kind === "replenishment" ? "zone" : "branch"
              }&office=${request.fromOfficeId}`}
            >
              Open receipt
            </Link>
          </p>
        )}
        {mayReserve && request.status === "Awaiting Stock" && (
          <div className="button-row">
            <button type="button" className="btn" onClick={reserveAvailable}>
              Reserve available
            </button>
          </div>
        )}
        {mayDecide && amending && (
          <div className="button-row">
            <button type="button" className="btn" onClick={amend}>
              Amend down
            </button>
          </div>
        )}

        {mayCancel &&
          [
            "Submitted",
            "Under Review",
            "Approved",
            "Partially Approved",
            "Awaiting Stock",
            "Ready for Dispatch",
          ].includes(request.status) && (
            <div className="filter-field">
              <label htmlFor="cancel-reason">Cancellation reason</label>
              <input
                id="cancel-reason"
                type="text"
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
              />
              <div className="button-row">
                <button type="button" className="btn" onClick={cancelRequest}>
                  Cancel request
                </button>
              </div>
            </div>
          )}

        {error !== null && <p className="empty-state">{error}</p>}
        {message !== null && <p className="empty-state">{message}</p>}
      </section>

      <section className="panel">
        <h2>Timeline</h2>
        <RequestTimeline request={request} />
      </section>
    </main>
  );
}
