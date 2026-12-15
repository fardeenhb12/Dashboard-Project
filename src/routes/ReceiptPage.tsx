import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { RequestTimeline } from "../components/RequestTimeline";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { OFFICES, officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";
import { readPolicySettings } from "../data/settingsStore";
import { itemLabel } from "../data/itemCatalog";
import { canPerform } from "../domain/access";
import type { StockRequest } from "../domain/request";

export interface ReceiptPageProps {
  requestId: string;
  now?: () => Date;
}

function firstBranchId(): string {
  return OFFICES.find((office) => office.role === "branch")?.id ?? "branch-north-1";
}

function operationId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Math.random());
}

export function ReceiptPage({ requestId, now = () => new Date() }: ReceiptPageProps) {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const officeId = context?.officeId ?? firstBranchId();
  const actor = currentActor(officeId);
  const [store] = useState(() => createRequestStore({ now }));

  const initial = store.getVisibleRequest(actor, requestId);
  const [request, setRequest] = useState<StockRequest | null>(initial);
  const [received, setReceived] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (initial?.lines ?? []).map((line) => [line.id, String(line.receivedQuantity)]),
    ),
  );
  const [damaged, setDamaged] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (initial?.lines ?? []).map((line) => [line.id, String(line.damagedQuantity)]),
    ),
  );
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
          <Link className="btn" to="/requests">
            Back to requests
          </Link>
        </section>
      </main>
    );
  }

  const canReceive = canPerform(actor.role, "confirmReceipt");
  const finalized = request.receiptFinalizedAt !== null;

  function confirm() {
    const result = store.confirmReceipt(
      actor,
      request!.id,
      {
        operationId: operationId(),
        branchStockTracking: readPolicySettings().branchStockTracking,
        lines: request!.lines.map((line) => ({
          lineId: line.id,
          receivedQuantity: Number(received[line.id] ?? line.receivedQuantity),
          damagedQuantity: Number(damaged[line.id] ?? line.damagedQuantity),
        })),
      },
      request!.version,
    );
    if (!result.ok) {
      setError(
        result.code === "receipt_exceeds_dispatch"
          ? "Received cannot be below the earlier total or above the dispatched quantity."
          : "The receipt could not be recorded.",
      );
      return;
    }
    setRequest(result.data);
    setError(null);
    setMessage(`Receipt recorded: ${result.data.status}.`);
  }

  function resolve(lineId: string, type: "acceptShortage" | "stockAdjustment") {
    const result = store.resolveDiscrepancy(actor, request!.id, {
      operationId: operationId(),
      lineId,
      branchStockTracking: readPolicySettings().branchStockTracking,
      reason: reasons[lineId] ?? "",
      resolution: type === "acceptShortage" ? { type } : { type },
    });
    if (!result.ok) {
      setError(
        result.code === "reason_required"
          ? "A reason is required to dispose of a discrepancy."
          : "The discrepancy could not be resolved.",
      );
      return;
    }
    setRequest(result.data);
    setError(null);
    setMessage(`Discrepancy resolved: ${result.data.status}.`);
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>{request.reference}</h1>
          <p>
            {officeName(request.fromOfficeId)} receiving from{" "}
            {officeName(request.toOfficeId)} · {request.status}
          </p>
        </div>
        <Link className="btn" to="/requests">
          Back to requests
        </Link>
      </header>

      <section className="panel">
        {!canReceive && (
          <p className="empty-state">
            Only the receiving Branch Receiver or Zone Inventory Manager can record a
            receipt.
          </p>
        )}
        {finalized && (
          <p className="empty-state">This receipt is finalized and read-only.</p>
        )}

        <div className="table-scroll">
          <table className="transactions-table" aria-label="Receipt lines">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col" className="num">
                  Dispatched
                </th>
                <th scope="col" className="num">
                  Received
                </th>
                <th scope="col" className="num">
                  Damaged
                </th>
                <th scope="col" className="num">
                  Accepted short
                </th>
                <th scope="col">Reason</th>
                <th scope="col">Disposition</th>
              </tr>
            </thead>
            <tbody>
              {request.lines.map((line) => (
                <tr key={line.id}>
                  <td>{itemLabel(line.itemId)}</td>
                  <td className="num">{line.dispatchedQuantity}</td>
                  <td className="num">
                    <input
                      type="number"
                      min={line.receivedQuantity}
                      max={line.dispatchedQuantity}
                      aria-label={`Received ${itemLabel(line.itemId)}`}
                      value={received[line.id] ?? ""}
                      disabled={!canReceive || finalized}
                      onChange={(event) =>
                        setReceived((current) => ({
                          ...current,
                          [line.id]: event.target.value,
                        }))
                      }
                    />
                  </td>
                  <td className="num">
                    <input
                      type="number"
                      min={line.damagedQuantity}
                      aria-label={`Damaged ${itemLabel(line.itemId)}`}
                      value={damaged[line.id] ?? ""}
                      disabled={!canReceive || finalized}
                      onChange={(event) =>
                        setDamaged((current) => ({
                          ...current,
                          [line.id]: event.target.value,
                        }))
                      }
                    />
                  </td>
                  <td className="num">{line.acceptedShortageQuantity}</td>
                  <td>
                    <input
                      type="text"
                      aria-label={`Disposition reason for ${itemLabel(line.itemId)}`}
                      value={reasons[line.id] ?? ""}
                      disabled={!canReceive || finalized}
                      onChange={(event) =>
                        setReasons((current) => ({
                          ...current,
                          [line.id]: event.target.value,
                        }))
                      }
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      disabled={!canReceive || finalized}
                      onClick={() => resolve(line.id, "acceptShortage")}
                    >
                      Accept shortage
                    </button>{" "}
                    <button
                      type="button"
                      className="btn"
                      disabled={!canReceive || finalized || line.damagedQuantity === 0}
                      onClick={() => resolve(line.id, "stockAdjustment")}
                    >
                      Resolve damage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canReceive && !finalized && (
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={confirm}>
              Confirm receipt
            </button>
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
