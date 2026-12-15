import { describe, expect, test } from "vitest";
import type { Actor } from "../domain/access";
import { createRequestStore, type StorageLike } from "./requestStore";

const NOW = new Date("2026-12-10T06:00:00.000Z");

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

function actor(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "user-bn1-req",
    name: "Requester One",
    role: "br_requester",
    officeId: "branch-north-1",
    approveBeyondAvailableStockAt: [],
    ...overrides,
  };
}

function createStore(storage = createMemoryStorage()) {
  return createRequestStore({ now: () => NOW, storage });
}

describe("createDraft", () => {
  test("creates a Draft for the branch's zone with no reference and a created event", () => {
    const store = createStore();
    const result = store.createDraft(actor(), {
      kind: "branch",
      lines: [{ itemId: "item-a4-paper", requestedQuantity: 5 }],
      justification: "Monthly top-up",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const draft = result.data;
    expect(draft.status).toBe("Draft");
    expect(draft.reference).toBe("");
    expect(draft.fromOfficeId).toBe("branch-north-1");
    expect(draft.toOfficeId).toBe("zone-north");
    expect(draft.lines[0].requestedQuantity).toBe(5);
    expect(draft.events.map((event) => event.action)).toEqual(["created"]);
    expect(store.getRequest(draft.id)?.status).toBe("Draft");
  });

  test("merges duplicate item lines", () => {
    const result = createStore().createDraft(actor(), {
      kind: "branch",
      lines: [
        { itemId: "item-a4-paper", requestedQuantity: 2 },
        { itemId: "item-a4-paper", requestedQuantity: 3 },
      ],
      justification: "Top-up",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.lines).toHaveLength(1);
    expect(result.data.lines[0].requestedQuantity).toBe(5);
  });

  test.each([
    ["no lines", []],
    ["zero quantity", [{ itemId: "item-a4-paper", requestedQuantity: 0 }]],
    ["fractional quantity", [{ itemId: "item-a4-paper", requestedQuantity: 1.5 }]],
  ])("refuses %s", (_label, lines) => {
    const result = createStore().createDraft(actor(), {
      kind: "branch",
      lines: lines as { itemId: string; requestedQuantity: number }[],
      justification: "Top-up",
    });
    expect(result).toEqual({ ok: false, code: "quantity_out_of_range" });
  });

  test("needs a justification", () => {
    const result = createStore().createDraft(actor(), {
      kind: "branch",
      lines: [{ itemId: "item-a4-paper", requestedQuantity: 1 }],
      justification: "   ",
    });
    expect(result).toEqual({ ok: false, code: "reason_required" });
  });

  test("refuses a role that cannot raise the kind", () => {
    const store = createStore();
    expect(
      store.createDraft(actor({ role: "br_receiver" }), {
        kind: "branch",
        lines: [{ itemId: "item-a4-paper", requestedQuantity: 1 }],
        justification: "Top-up",
      }),
    ).toEqual({ ok: false, code: "forbidden_role" });

    expect(
      store.createDraft(actor(), {
        kind: "replenishment",
        lines: [{ itemId: "item-a4-paper", requestedQuantity: 1 }],
        justification: "Top-up",
      }),
    ).toEqual({ ok: false, code: "forbidden_role" });
  });
});

describe("updateDraft and discardDraft", () => {
  function seedDraft(store: ReturnType<typeof createStore>) {
    const result = store.createDraft(actor(), {
      kind: "branch",
      lines: [{ itemId: "item-a4-paper", requestedQuantity: 2 }],
      justification: "Top-up",
    });
    if (!result.ok) throw new Error("seed failed");
    return result.data;
  }

  test("the creator edits quantities and justification", () => {
    const store = createStore();
    const draft = seedDraft(store);
    const result = store.updateDraft(actor(), draft.id, {
      lines: [{ itemId: "item-a4-paper", requestedQuantity: 4 }],
      justification: "Revised top-up",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.lines[0].requestedQuantity).toBe(4);
    expect(result.data.justification).toBe("Revised top-up");
    expect(result.data.events.at(-1)?.action).toBe("edited");
    expect(result.data.events.at(-1)?.changes).toEqual([
      expect.objectContaining({ lineId: draft.lines[0].id, from: 2, to: 4 }),
    ]);
  });

  test("keeps line ids unique across sequential line removals and additions", () => {
    const store = createStore();
    const created = store.createDraft(actor(), {
      kind: "branch",
      lines: [
        { itemId: "item-paper", requestedQuantity: 2 },
        { itemId: "item-pens", requestedQuantity: 3 },
      ],
      justification: "Top-up",
    });
    if (!created.ok) throw new Error("seed failed");

    const firstEdit = store.updateDraft(actor(), created.data.id, {
      lines: [
        { itemId: "item-paper", requestedQuantity: 2 },
        { itemId: "item-tape", requestedQuantity: 1 },
      ],
      justification: "Swap item 2",
    });
    expect(firstEdit.ok).toBe(true);

    const secondEdit = store.updateDraft(actor(), created.data.id, {
      lines: [
        { itemId: "item-tape", requestedQuantity: 1 },
        { itemId: "item-clips", requestedQuantity: 4 },
      ],
      justification: "Swap item 1",
    });
    expect(secondEdit.ok).toBe(true);
    if (!secondEdit.ok) return;

    const ids = secondEdit.data.lines.map((line) => line.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("a colleague cannot edit or discard the draft", () => {
    const store = createStore();
    const draft = seedDraft(store);
    const other = actor({ id: "other-requester" });

    expect(
      store.updateDraft(other, draft.id, {
        lines: [{ itemId: "item-a4-paper", requestedQuantity: 1 }],
        justification: "Mine now",
      }),
    ).toEqual({ ok: false, code: "forbidden_role" });
    expect(store.discardDraft(other, draft.id)).toEqual({
      ok: false,
      code: "forbidden_role",
    });
  });

  test("discard removes the draft and consumes no reference", () => {
    const store = createStore();
    const before = store.getSnapshot().nextReferenceSeq;
    const draft = seedDraft(store);

    expect(store.discardDraft(actor(), draft.id)).toEqual({ ok: true, data: null });
    expect(store.getRequest(draft.id)).toBeNull();
    expect(store.getSnapshot().nextReferenceSeq).toBe(before);
  });

  test("only drafts can be edited or discarded", () => {
    const store = createStore();
    const submitted = store.submit(actor(), "req-draft");
    expect(submitted.ok).toBe(true);

    expect(
      store.updateDraft(actor({ id: "user-bn1-req" }), "req-draft", {
        lines: [{ itemId: "item-a4-paper", requestedQuantity: 1 }],
        justification: "Late edit",
      }),
    ).toEqual({ ok: false, code: "invalid_status" });
    expect(store.discardDraft(actor({ id: "user-bn1-req" }), "req-draft")).toEqual({
      ok: false,
      code: "invalid_status",
    });
  });
});

describe("submit", () => {
  test("assigns the next reference, stamps submission, and emits one event", () => {
    const store = createStore();
    const before = store.getSnapshot().nextReferenceSeq;
    const created = store.createDraft(actor(), {
      kind: "branch",
      lines: [{ itemId: "item-a4-paper", requestedQuantity: 3 }],
      justification: "Top-up",
    });
    if (!created.ok) throw new Error("create failed");

    const result = store.submit(actor(), created.data.id);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.reference).toBe(`ST-REQ-2026-${String(before).padStart(5, "0")}`);
    expect(result.data.status).toBe("Submitted");
    expect(result.data.submittedAt).toBe(NOW.toISOString());
    expect(result.data.events.at(-1)?.action).toBe("submitted");
    expect(result.data.events.at(-1)?.fromStatus).toBe("Draft");
    expect(result.data.events.at(-1)?.toStatus).toBe("Submitted");
    expect(store.getSnapshot().nextReferenceSeq).toBe(before + 1);
  });

  test("a submitted request survives a reload", () => {
    const storage = createMemoryStorage();
    const store = createStore(storage);
    const created = store.createDraft(actor(), {
      kind: "branch",
      lines: [{ itemId: "item-a4-paper", requestedQuantity: 1 }],
      justification: "Top-up",
    });
    if (!created.ok) throw new Error("create failed");
    const submitted = store.submit(actor(), created.data.id);
    if (!submitted.ok) throw new Error("submit failed");

    const reloaded = createStore(storage);
    expect(reloaded.getRequest(submitted.data.id)?.status).toBe("Submitted");
    expect(reloaded.getRequest(submitted.data.id)?.reference).toBe(
      submitted.data.reference,
    );
  });

  test("a stranger cannot submit a draft they do not own", () => {
    const store = createStore();
    const created = store.createDraft(actor(), {
      kind: "branch",
      lines: [{ itemId: "item-a4-paper", requestedQuantity: 1 }],
      justification: "Top-up",
    });
    if (!created.ok) throw new Error("create failed");

    expect(store.submit(actor({ id: "stranger" }), created.data.id)).toEqual({
      ok: false,
      code: "forbidden_role",
    });
  });
});
