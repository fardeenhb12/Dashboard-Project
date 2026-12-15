import { useEffect, useMemo, useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { OFFICES, officeName } from "../data/offices";
import { createMockInventoryRepository } from "../data/inventoryRepository";
import { createRequestStore } from "../data/requestStore";
import { inactiveItemIds, itemLabel } from "../data/itemCatalog";
import type { InventoryRepository, InventoryRow } from "../domain/inventory";
import { canPerform } from "../domain/access";
import type { CommandError, RequestKind } from "../domain/request";

export interface NewRequestPageProps {
  repository?: InventoryRepository;
  now?: () => Date;
}

function firstBranchId(): string {
  return OFFICES.find((office) => office.role === "branch")?.id ?? "branch-north-1";
}

function messageForError(code: CommandError): string {
  switch (code) {
    case "quantity_out_of_range":
      return "Enter a whole number of 1 or more for at least one item.";
    case "reason_required":
      return "Justification is required.";
    case "forbidden_role":
    case "self_approval":
      return "This demo actor cannot raise this request.";
    case "not_found":
    case "invalid_status":
      return "That draft is no longer available.";
    default:
      return "The request could not be saved.";
  }
}

export function NewRequestPage({
  repository: repositoryProp,
  now = () => new Date(),
}: NewRequestPageProps = {}) {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const kind: RequestKind =
    params.get("kind") === "replenishment" ? "replenishment" : "branch";
  const linkedTo = params.get("linkedTo");
  const context = contextFromLocation(pathname, search);
  const officeId =
    kind === "replenishment"
      ? (context?.officeId ??
        OFFICES.find((office) => office.role === "zone")?.id ??
        "zone-north")
      : context?.role === "branch"
        ? context.officeId
        : firstBranchId();
  const actor = currentActor(officeId);
  const allowed = canPerform(
    actor.role,
    kind === "branch" ? "createBranchRequest" : "createReplenishmentRequest",
  );
  const actionLabel = kind === "branch" ? "Branch Requester" : "Zone Inventory Manager";

  const repository = useMemo(
    () => repositoryProp ?? createMockInventoryRepository({ now: now() }),
    [repositoryProp, now],
  );
  const store = useMemo(() => createRequestStore({ now }), [now]);

  const prefill = (() => {
    if (linkedTo === null)
      return { quantities: {} as Record<string, string>, justification: "" };
    const linked = store.getVisibleRequest(actor, linkedTo);
    if (linked === null)
      return { quantities: {} as Record<string, string>, justification: "" };
    const quantities: Record<string, string> = {};
    for (const line of linked.lines) {
      const gap = line.requestedQuantity - line.approvedQuantity;
      if (gap > 0) quantities[line.itemId] = String(gap);
    }
    return { quantities, justification: `Shortfall from ${linked.reference}` };
  })();

  const [rows, setRows] = useState<InventoryRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, string>>(
    prefill.quantities,
  );
  const [justification, setJustification] = useState(prefill.justification);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    repository
      .getInventory({ scope: { kind: "admin" }, search: "", lowStockOnly: false })
      .then(
        (snapshot) => {
          if (cancelled) return;
          const hidden = inactiveItemIds();
          setRows(snapshot.rows.filter((row) => !hidden.has(row.id)));
        },
        () => {
          if (!cancelled) setLoadError("The catalog could not be loaded.");
        },
      );
    return () => {
      cancelled = true;
    };
  }, [repository]);

  function lines() {
    return Object.entries(quantities)
      .filter(([, value]) => value.trim() !== "")
      .map(([itemId, value]) => ({ itemId, requestedQuantity: Number(value) }));
  }

  function save() {
    const result =
      draftId === null
        ? store.createDraft(actor, {
            kind,
            lines: lines(),
            justification,
            linkedRequestId: linkedTo,
          })
        : store.updateDraft(actor, draftId, { lines: lines(), justification });

    if (!result.ok) {
      setError(messageForError(result.code));
      setMessage(null);
      return;
    }
    setDraftId(result.data.id);
    setError(null);
    setMessage("Draft saved.");
  }

  function submit() {
    let id = draftId;
    if (id === null) {
      const created = store.createDraft(actor, {
        kind,
        lines: lines(),
        justification,
        linkedRequestId: linkedTo,
      });
      if (!created.ok) {
        setError(messageForError(created.code));
        return;
      }
      id = created.data.id;
    } else {
      const updated = store.updateDraft(actor, id, {
        lines: lines(),
        justification,
      });
      if (!updated.ok) {
        setError(messageForError(updated.code));
        return;
      }
    }

    const result = store.submit(actor, id);
    if (!result.ok) {
      setError(messageForError(result.code));
      return;
    }
    setDraftId(null);
    setQuantities({});
    setJustification("");
    setError(null);
    setMessage(`Submitted as ${result.data.reference}.`);
  }

  function discard() {
    if (draftId === null) return;
    const result = store.discardDraft(actor, draftId);
    if (!result.ok) {
      setError(messageForError(result.code));
      return;
    }
    setDraftId(null);
    setError(null);
    setMessage("Draft discarded.");
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>
            {kind === "branch" ? "New branch request" : "New replenishment request"}
          </h1>
          <p>
            {officeName(officeId)} · {actionLabel} · synthetic data
          </p>
        </div>
        <Link className="btn" to="/requests">
          Back to requests
        </Link>
      </header>

      {!allowed ? (
        <section className="panel">
          <p className="empty-state">
            Only a {actionLabel} can raise this request. Pick one in the Demo actor
            selector.
          </p>
        </section>
      ) : (
        <section className="panel">
          {loadError !== null && <p className="empty-state">{loadError}</p>}
          {rows === null && loadError === null && (
            <p className="empty-state">Loading catalog…</p>
          )}
          {rows !== null && (
            <div className="table-scroll">
              <table
                className="transactions-table inventory-table"
                aria-label="Request catalog"
              >
                <thead>
                  <tr>
                    <th scope="col">SKU</th>
                    <th scope="col">Item</th>
                    <th scope="col">Unit</th>
                    <th scope="col" className="num">
                      Quantity
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.sku}</td>
                      <td>{itemLabel(row.id)}</td>
                      <td>{row.unit}</td>
                      <td className="num">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          aria-label={`Quantity for ${itemLabel(row.id)}`}
                          value={quantities[row.id] ?? ""}
                          onChange={(event) =>
                            setQuantities((current) => ({
                              ...current,
                              [row.id]: event.target.value,
                            }))
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="filter-field">
            <label htmlFor="request-justification">Justification</label>
            <textarea
              id="request-justification"
              value={justification}
              onChange={(event) => setJustification(event.target.value)}
            />
          </div>

          <div className="button-row">
            <button type="button" className="btn" onClick={save}>
              Save draft
            </button>
            <button type="button" className="btn btn-primary" onClick={submit}>
              Submit request
            </button>
            <button
              type="button"
              className="btn"
              onClick={discard}
              disabled={draftId === null}
            >
              Discard draft
            </button>
          </div>

          {error !== null && <p className="empty-state">{error}</p>}
          {message !== null && <p className="empty-state">{message}</p>}
        </section>
      )}
    </main>
  );
}
