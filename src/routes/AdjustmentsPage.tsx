import { useReducer, useState } from "react";
import { currentActor } from "../app/demoSession";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { actorById } from "../data/actors";
import { createCatalogStore } from "../data/catalogStore";
import { itemLabel } from "../data/itemCatalog";
import { officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";
import type { CommandError } from "../domain/request";

function messageFor(code: CommandError): string {
  switch (code) {
    case "reason_required":
      return "A reason is required.";
    case "quantity_out_of_range":
      return "Enter a whole, non-zero change that leaves the balance at zero or more.";
    case "not_found":
      return "That item no longer exists. Pick another.";
    default:
      return "That adjustment was refused.";
  }
}

function actorName(id: string): string {
  return actorById(id)?.name.split(" · ")[0] ?? id;
}

export function AdjustmentsPage() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const officeId = context?.officeId ?? "admin";
  const actor = currentActor(officeId);
  const allowed =
    actor.role === "admin_inv_manager" || actor.role === "zone_inv_manager";
  const [store] = useState(() => createRequestStore());
  const [catalog] = useState(() => createCatalogStore());
  const items = catalog.list().filter((item) => item.active);
  const [itemId, setItemId] = useState(items[0]?.id ?? "");
  const [delta, setDelta] = useState("0");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [, bump] = useReducer((count: number) => count + 1, 0);

  if (!allowed) {
    return (
      <main className="page-shell">
        <header className="dashboard-header">
          <h1>Adjustments</h1>
        </header>
        <section className="panel">
          <p className="empty-state">
            Only an Admin Inventory Manager or a Zone Inventory Manager can record a
            stock adjustment. Pick one in the Demo actor selector.
          </p>
        </section>
      </main>
    );
  }

  const balance =
    store
      .listBalances(officeId)
      .find((row) => row.itemId === itemId)?.available ?? 0;
  const recent = store
    .getSnapshot()
    .ledger.filter(
      (entry) => entry.kind === "adjustment" && entry.officeId === officeId,
    )
    .sort((left, right) => right.at.localeCompare(left.at));

  function record(): void {
    const result = store.adjustStock(actor, {
      officeId,
      itemId,
      delta: Number(delta),
      reason,
    });
    if (!result.ok) {
      setError(messageFor(result.code));
      setMessage(null);
      return;
    }
    setError(null);
    setMessage(
      `Adjusted ${itemLabel(result.data.itemId)}: ${result.data.before} → ${result.data.after}.`,
    );
    setDelta("0");
    setReason("");
    bump();
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Adjustments</h1>
          <p>
            {officeName(officeId)} · reasoned stock correction · {recent.length}{" "}
            recorded
          </p>
        </div>
      </header>

      <section className="panel">
        <h2>Record an adjustment</h2>
        <div className="filter-bar">
          <label className="filter-field">
            Item
            <select value={itemId} onChange={(event) => setItemId(event.target.value)}>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            Change
            <input
              type="number"
              step={1}
              value={delta}
              onChange={(event) => setDelta(event.target.value)}
            />
          </label>
          <label className="filter-field">
            Reason
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
        </div>
        <p>Current available: {balance}</p>
        <div className="button-row">
          <button type="button" className="btn btn-primary" onClick={record}>
            Record adjustment
          </button>
        </div>
        {error !== null && <p className="empty-state">{error}</p>}
        {message !== null && <p className="empty-state">{message}</p>}
      </section>

      <section className="panel">
        <h2>Recent adjustments</h2>
        {recent.length === 0 ? (
          <p className="empty-state">
            No adjustments recorded for this office yet.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="transactions-table" aria-label="Recent adjustments">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Item</th>
                  <th scope="col" className="num">
                    Change
                  </th>
                  <th scope="col" className="num">
                    Balance
                  </th>
                  <th scope="col">By</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.at.slice(0, 16).replace("T", " ")}</td>
                    <td>{itemLabel(entry.itemId)}</td>
                    <td className="num">
                      {entry.quantity > 0 ? `+${entry.quantity}` : entry.quantity}
                    </td>
                    <td className="num">
                      {entry.before} → {entry.after}
                    </td>
                    <td>{actorName(entry.actorId)}</td>
                    <td>{entry.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
