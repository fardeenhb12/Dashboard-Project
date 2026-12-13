import { useReducer, useState } from "react";
import { currentActor } from "../app/demoSession";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { actorById } from "../data/actors";
import { createCatalogStore } from "../data/catalogStore";
import { officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";
import { createSettingsStore } from "../data/settingsStore";
import type { CommandError } from "../domain/request";

function messageFor(code: CommandError): string {
  switch (code) {
    case "count_empty":
      return "Enter at least one counted quantity.";
    case "quantity_out_of_range":
      return "Counts must be whole numbers at zero or more.";
    case "not_found":
      return "One of those items is no longer in the catalog. Reload and try again.";
    case "forbidden_role":
      return "You cannot count stock for this office.";
    default:
      return "That count was refused.";
  }
}

function actorName(id: string): string {
  return actorById(id)?.name.split(" · ")[0] ?? id;
}

export function StockCountsPage() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const officeId = context?.officeId ?? "admin";
  const actor = currentActor(officeId);
  const allowed =
    actor.role === "admin_inv_manager" || actor.role === "zone_inv_manager";
  const [store] = useState(() => createRequestStore());
  const [catalog] = useState(() => createCatalogStore());
  const [settings] = useState(() => createSettingsStore().get());  const [counted, setCounted] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [, bump] = useReducer((count: number) => count + 1, 0);

  if (!allowed) {
    return (
      <main className="page-shell">
        <header className="dashboard-header">
          <h1>Stock counts</h1>
        </header>
        <section className="panel">
          <p className="empty-state">
            Only an Admin Inventory Manager or a Zone Inventory Manager can count
            stock. Pick one in the Demo actor selector.
          </p>
        </section>
      </main>
    );
  }

  const items = catalog.list();
  const balances = new Map(
    store.listBalances(officeId).map((row) => [row.itemId, row.available]),
  );
  const sessions = store
    .getSnapshot()
    .stockCounts.filter((session) => session.officeId === officeId)
    .sort((left, right) => right.at.localeCompare(left.at));

  function complete(): void {
    const lines = Object.entries(counted)
      .filter(([, value]) => value.trim() !== "")
      .map(([itemId, value]) => ({ itemId, counted: Number(value) }));
    if (lines.length === 0) {
      setError(messageFor("count_empty"));
      setMessage(null);
      return;
    }
    const result = store.completeStockCount(actor, { officeId, lines });
    if (!result.ok) {
      setError(messageFor(result.code));
      setMessage(null);
      return;
    }
    const variances = result.data.lines.filter((line) => line.variance !== 0).length;
    setError(null);
    setMessage(
      `Counted ${result.data.lines.length} items · ${variances} variance${variances === 1 ? "" : "s"} posted.`,
    );
    setCounted({});
    bump();
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Stock counts</h1>
          <p>
            {officeName(officeId)} · {sessions.length} counted session
            {sessions.length === 1 ? "" : "s"}
          </p>
        </div>
      </header>

      {!settings.stockCounts ? (
        <section className="panel">
          <p className="empty-state">
            Stock counts are switched off. Turn on Q-07 in Settings to record a count.
          </p>
        </section>
      ) : (
        <section className="panel">
          <h2>Count the shelf</h2>
          <p className="empty-state">
            Leave a row blank to skip it. Completing the count posts a reasoned
            adjustment for every variance.
          </p>
          <div className="table-scroll">
            <table className="transactions-table" aria-label="Items to count">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col" className="num">
                    Expected
                  </th>
                  <th scope="col">Counted</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td className="num">{balances.get(item.id) ?? 0}</td>
                    <td>
                      <input
                        aria-label={`Counted quantity for ${item.name}`}
                        type="number"
                        min={0}
                        step={1}
                        value={counted[item.id] ?? ""}
                        onChange={(event) =>
                          setCounted({ ...counted, [item.id]: event.target.value })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={complete}>
              Complete count
            </button>
          </div>
          {error !== null && <p className="empty-state">{error}</p>}
          {message !== null && <p className="empty-state">{message}</p>}
        </section>
      )}

      <section className="panel">
        <h2>Recent sessions</h2>
        {sessions.length === 0 ? (
          <p className="empty-state">No counts recorded for this office yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="transactions-table" aria-label="Stock count sessions">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Office</th>
                  <th scope="col" className="num">
                    Items
                  </th>
                  <th scope="col" className="num">
                    Variances
                  </th>
                  <th scope="col">By</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td>{session.at.slice(0, 16).replace("T", " ")}</td>
                    <td>{officeName(session.officeId)}</td>
                    <td className="num">{session.lines.length}</td>
                    <td className="num">
                      {session.lines.filter((line) => line.variance !== 0).length}
                    </td>
                    <td>{actorName(session.actorId)}</td>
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
