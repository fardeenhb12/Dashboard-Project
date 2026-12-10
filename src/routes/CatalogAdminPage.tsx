import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { createCatalogStore } from "../data/catalogStore";
import { ITEM_CATEGORIES, type ItemCategory } from "../domain/item";
import type { CatalogError, CatalogInput } from "../domain/catalog";

const EMPTY: CatalogInput = {
  sku: "",
  name: "",
  category: "Other",
  description: "",
  unit: "",
  packSize: null,
  minLevel: 0,
  reorderLevel: 0,
  maxLevel: null,
};

function messageFor(code: CatalogError): string {
  switch (code) {
    case "sku_required":
      return "SKU is required.";
    case "sku_taken":
      return "That SKU already exists.";
    case "name_required":
      return "Name is required.";
    case "unit_required":
      return "Unit is required.";
    case "level_invalid":
      return "Levels must be whole numbers with min ≤ reorder ≤ max.";
  }
}

function numberOrNull(value: string, nullable: boolean): number | null {
  if (value.trim() === "") return nullable ? null : 0;
  return Number(value);
}

export interface CatalogAdminPageProps {
  now?: () => Date;
}

export function CatalogAdminPage({ now = () => new Date() }: CatalogAdminPageProps = {}) {
  const actor = currentActor("admin");
  const allowed = actor.role === "admin_inv_manager";
  const [store] = useState(() => createCatalogStore({ now }));
  const [items, setItems] = useState(() => store.list());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CatalogInput>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function refresh(): void {
    setItems(store.list());
  }

  function startCreate(): void {
    setEditingId(null);
    setForm(EMPTY);
    setError(null);
    setMessage(null);
  }

  function startEdit(id: string): void {
    const item = store.get(id);
    if (!item) return;
    setEditingId(id);
    setForm({
      sku: item.sku,
      name: item.name,
      category: item.category,
      description: item.description,
      unit: item.unit,
      packSize: item.packSize,
      minLevel: item.minLevel,
      reorderLevel: item.reorderLevel,
      maxLevel: item.maxLevel,
    });
    setError(null);
    setMessage(null);
  }

  function save(): void {
    const result =
      editingId === null ? store.create(form) : store.update(editingId, form);
    if (!result.ok) {
      setError(messageFor(result.code));
      setMessage(null);
      return;
    }
    refresh();
    setEditingId(result.data.id);
    setError(null);
    setMessage(editingId === null ? "Item created." : "Item updated.");
  }

  function toggleActive(id: string, active: boolean): void {
    store.setActive(id, active);
    refresh();
    setMessage(active ? "Item activated." : "Item deactivated.");
  }

  if (!allowed) {
    return (
      <main className="page-shell">
        <header className="dashboard-header">
          <h1>Catalog</h1>
        </header>
        <section className="panel">
          <p className="empty-state">
            Only an Admin Inventory Manager can change the catalog. Pick one in the
            Demo actor selector.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Catalog</h1>
          <p>{items.length} items · {items.filter((item) => item.active).length} active</p>
        </div>
        <Link className="btn btn-primary" to="/inventory">
          View inventory
        </Link>
      </header>

      <section className="panel">
        <h2>{editingId === null ? "New item" : "Edit item"}</h2>
        <div className="filter-bar">
          <label className="filter-field">
            SKU
            <input
              value={form.sku}
              onChange={(event) => setForm({ ...form, sku: event.target.value })}
            />
          </label>
          <label className="filter-field">
            Name
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </label>
          <label className="filter-field">
            Category
            <select
              value={form.category}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value as ItemCategory })
              }
            >
              {ITEM_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            Unit
            <input
              value={form.unit}
              onChange={(event) => setForm({ ...form, unit: event.target.value })}
            />
          </label>
          <label className="filter-field">
            Min level
            <input
              type="number"
              min={0}
              value={form.minLevel}
              onChange={(event) =>
                setForm({ ...form, minLevel: numberOrNull(event.target.value, false) ?? 0 })
              }
            />
          </label>
          <label className="filter-field">
            Reorder level
            <input
              type="number"
              min={0}
              value={form.reorderLevel}
              onChange={(event) =>
                setForm({
                  ...form,
                  reorderLevel: numberOrNull(event.target.value, false) ?? 0,
                })
              }
            />
          </label>
          <label className="filter-field">
            Max level
            <input
              type="number"
              min={0}
              value={form.maxLevel ?? ""}
              onChange={(event) =>
                setForm({ ...form, maxLevel: numberOrNull(event.target.value, true) })
              }
            />
          </label>
          <label className="filter-field">
            Pack size
            <input
              type="number"
              min={1}
              value={form.packSize ?? ""}
              onChange={(event) =>
                setForm({ ...form, packSize: numberOrNull(event.target.value, true) })
              }
            />
          </label>
          <label className="filter-field">
            Description
            <input
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </label>
        </div>
        <div className="button-row">
          <button type="button" className="btn btn-primary" onClick={save}>
            {editingId === null ? "Create item" : "Save item"}
          </button>
          <button type="button" className="btn" onClick={startCreate}>
            New item
          </button>
        </div>
        {error !== null && <p className="empty-state">{error}</p>}
        {message !== null && <p className="empty-state">{message}</p>}
      </section>

      <section className="panel">
        <div className="table-scroll">
          <table className="transactions-table" aria-label="Catalog items">
            <thead>
              <tr>
                <th scope="col">SKU</th>
                <th scope="col">Name</th>
                <th scope="col">Category</th>
                <th scope="col">Unit</th>
                <th scope="col" className="num">
                  Reorder
                </th>
                <th scope="col">State</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.sku}</td>
                  <td>{item.name}</td>
                  <td>{item.category}</td>
                  <td>{item.unit}</td>
                  <td className="num">{item.reorderLevel}</td>
                  <td>{item.active ? "Active" : "Inactive"}</td>
                  <td>
                    <button type="button" className="btn" onClick={() => startEdit(item.id)}>
                      Edit
                    </button>{" "}
                    <button
                      type="button"
                      className="btn"
                      onClick={() => toggleActive(item.id, !item.active)}
                    >
                      {item.active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
