import { useReducer, useState } from "react";
import { currentActor } from "../app/demoSession";
import { actorById } from "../data/actors";
import { createCatalogStore } from "../data/catalogStore";
import { itemLabel } from "../data/itemCatalog";
import { createRequestStore } from "../data/requestStore";
import type { CommandError } from "../domain/request";

function messageFor(code: CommandError): string {
  switch (code) {
    case "reference_required":
      return "A reference is required.";
    case "quantity_out_of_range":
      return "Enter a whole quantity above zero.";
    case "date_invalid":
      return "Enter a real purchase date that is not in the future.";
    case "not_found":
      return "That item is not in the active catalog. Pick another.";
    default:
      return "That purchase was refused.";
  }
}

function actorName(id: string): string {
  return actorById(id)?.name.split(" · ")[0] ?? id;
}

function today(now: () => Date): string {
  return now().toISOString().slice(0, 10);
}

export interface PurchasesPageProps {
  now?: () => Date;
}

export function PurchasesPage({ now = () => new Date() }: PurchasesPageProps = {}) {
  const actor = currentActor("admin");
  const allowed = actor.role === "admin_inv_manager";
  const [store] = useState(() => createRequestStore({ now }));
  const [catalog] = useState(() => createCatalogStore({ now }));
  const items = catalog.list().filter((item) => item.active);
  const [itemId, setItemId] = useState(items[0]?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  const [purchasedOn, setPurchasedOn] = useState(() => today(now));
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [, bump] = useReducer((count: number) => count + 1, 0);

  if (!allowed) {
    return (
      <main className="page-shell">
        <header className="dashboard-header">
          <h1>Purchases</h1>
        </header>
        <section className="panel">
          <p className="empty-state">
            Only an Admin Inventory Manager can record a purchase. Pick one in the
            Demo actor selector.
          </p>
        </section>
      </main>
    );
  }

  const balance =
    store
      .listBalances("admin")
      .find((row) => row.itemId === itemId)?.available ?? 0;
  const recent = [...store.getSnapshot().purchases].sort((left, right) =>
    right.at.localeCompare(left.at),
  );

  function record(): void {
    const result = store.recordPurchase(actor, {
      itemId,
      quantity: Number(quantity),
      purchasedOn,
      reference,
    });
    if (!result.ok) {
      setError(messageFor(result.code));
      setMessage(null);
      return;
    }
    setError(null);
    setMessage(
      `Recorded ${result.data.quantity} × ${itemLabel(result.data.itemId)}: ${result.data.before} → ${result.data.after}.`,
    );
    setQuantity("1");
    setReference("");
    bump();
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Purchases</h1>
          <p>
            Central stock · received purchases only · {recent.length} recorded
          </p>
        </div>
      </header>

      <section className="panel">
        <h2>Record a purchase</h2>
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
            Quantity
            <input
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
          <label className="filter-field">
            Purchased on
            <input
              type="date"
              value={purchasedOn}
              onChange={(event) => setPurchasedOn(event.target.value)}
            />
          </label>
          <label className="filter-field">
            Reference
            <input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
        </div>
        <p>Current available: {balance}</p>
        <div className="button-row">
          <button type="button" className="btn btn-primary" onClick={record}>
            Record purchase
          </button>
        </div>
        {error !== null && <p className="empty-state">{error}</p>}
        {message !== null && <p className="empty-state">{message}</p>}
      </section>

      <section className="panel">
        <h2>Recent purchases</h2>
        {recent.length === 0 ? (
          <p className="empty-state">No purchases recorded yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="transactions-table" aria-label="Recent purchases">
              <thead>
                <tr>
                  <th scope="col">Purchased</th>
                  <th scope="col">Item</th>
                  <th scope="col" className="num">
                    Quantity
                  </th>
                  <th scope="col" className="num">
                    Balance
                  </th>
                  <th scope="col">Reference</th>
                  <th scope="col">By</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((purchase) => (
                  <tr key={purchase.id}>
                    <td>{purchase.purchasedOn}</td>
                    <td>{itemLabel(purchase.itemId)}</td>
                    <td className="num">+{purchase.quantity}</td>
                    <td className="num">
                      {purchase.before} → {purchase.after}
                    </td>
                    <td>{purchase.reference}</td>
                    <td>{actorName(purchase.actorId)}</td>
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
