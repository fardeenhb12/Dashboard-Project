import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { createSettingsStore } from "../data/settingsStore";

const DECIDED = [
  { id: "Q-02", answer: "Off", effect: "Inventory managers decide directly; no approver countersignature." },
  { id: "Q-03", answer: "Per request", effect: "No quota or allocation limit on any request." },
  { id: "Q-04", answer: "Record only", effect: "Purchases are recorded as stock received; no suppliers or purchase orders." },
  { id: "Q-05", answer: "Item level", effect: "Stock is tracked by item only; no issue-to-person step." },
  { id: "Q-06", answer: "Off", effect: "One request flow for everything; no emergency lane." },
  { id: "Q-07", answer: "In scope", effect: "Count sessions and a variance report arrive with the stock-count ticket." },
  { id: "Q-08", answer: "Out of scope", effect: "One unit per item; pack size stays descriptive metadata." },
];

export function SettingsPage() {
  const actor = currentActor("admin");
  const allowed = actor.role === "sys_admin";
  const [store] = useState(() => createSettingsStore());
  const [settings, setSettings] = useState(() => store.get());

  function setToggle(key: "branchStockTracking", value: boolean): void {
    setSettings(store.set(key, value));
  }

  if (!allowed) {
    return (
      <main className="page-shell">
        <header className="dashboard-header">
          <h1>Settings</h1>
        </header>
        <section className="panel">
          <p className="empty-state">
            Only a System Administrator can change settings. Pick one in the Demo
            actor selector.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Settings</h1>
          <p>Policy toggles for this demo · saved in this browser</p>
        </div>
      </header>

      <section className="panel" aria-labelledby="policy-toggles">
        <h2 id="policy-toggles">Policy toggles</h2>
        <div className="filter-bar">
          <label className="filter-field">
            <span>
              <input
                type="checkbox"
                checked={settings.branchStockTracking}
                onChange={(event) =>
                  setToggle("branchStockTracking", event.target.checked)
                }
              />{" "}
              Q-01 · Branch stock tracking
            </span>
            <span className="empty-state">
              On: a branch records a receipt balance and ledger row. Off: branches
              record receipts only.
            </span>
          </label>
          {[
            {
              id: "Q-04",
              label: "Q-04 · Procurement records",
              effect:
                "On: purchases are recorded against central stock. Off: no purchase records.",
              note: "Not built yet — lands with the purchase-records ticket.",
            },
            {
              id: "Q-07",
              label: "Q-07 · Stock counts",
              effect:
                "On: count sessions feed discrepancy resolution. Off: discrepancies come only from receiving.",
              note: "Not built yet — lands with the stock-count ticket.",
            },
          ].map((toggle) => (
            <label key={toggle.id} className="filter-field">
              <span>
                <input type="checkbox" checked={false} disabled readOnly /> {toggle.label}
              </span>
              <span className="empty-state">
                {toggle.effect} {toggle.note}
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="panel" aria-labelledby="decided-policies">
        <h2 id="decided-policies">Decided policies</h2>
        <div className="table-scroll">
          <table className="transactions-table" aria-label="Decided policies">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Answer</th>
                <th scope="col">Effect</th>
              </tr>
            </thead>
            <tbody>
              {DECIDED.map((decision) => (
                <tr key={decision.id}>
                  <td>{decision.id}</td>
                  <td>{decision.answer}</td>
                  <td>{decision.effect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="empty-state">
          Answers live in <code>docs/product/open-questions.md</code>; a toggle appears
          here only once its feature exists.
        </p>
      </section>
    </main>
  );
}
