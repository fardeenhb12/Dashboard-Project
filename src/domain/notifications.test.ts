import { describe, expect, test } from "vitest";
import { createRequestFixture } from "../data/requestFixture";
import type { Actor } from "./access";
import { notificationsFor } from "./notifications";

const NOW = new Date("2026-12-10T06:00:00.000Z");

function actor(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "actor-1",
    name: "Actor",
    role: "zone_approver",
    officeId: "zone-north",
    approveBeyondAvailableStockAt: [],
    ...overrides,
  };
}

describe("notifications", () => {
  const requests = createRequestFixture(NOW).requests;

  test("a submission notifies the fulfilling office only", () => {
    const zoneNotices = notificationsFor(actor(), requests).filter(
      (notice) => notice.title === "Request submitted",
    );
    expect(zoneNotices.length).toBeGreaterThan(0);
    expect(zoneNotices.every((notice) => notice.officeId === "zone-north")).toBe(true);

    const branchNotices = notificationsFor(
      actor({ role: "br_requester", officeId: "branch-north-1" }),
      requests,
    ).filter((notice) => notice.title === "Request submitted");
    expect(branchNotices).toEqual([]);
  });

  test("a decision notifies the requesting office", () => {
    const notices = notificationsFor(
      actor({ role: "br_requester", officeId: "branch-north-1" }),
      requests,
    ).filter((notice) => notice.title === "Decision recorded");
    expect(notices.length).toBeGreaterThan(0);
    expect(notices.every((notice) => notice.officeId === "branch-north-1")).toBe(true);
  });

  test("auditors see every notice, newest first", () => {
    const notices = notificationsFor(
      actor({ role: "auditor", officeId: "admin" }),
      requests,
    );
    expect(notices.length).toBeGreaterThan(0);
    for (let index = 1; index < notices.length; index += 1) {
      expect(notices[index - 1].at >= notices[index].at).toBe(true);
    }
  });

  test("only the six documented transitions produce notices", () => {
    const titles = new Set(
      notificationsFor(actor({ role: "auditor", officeId: "admin" }), requests).map(
        (notice) => notice.title,
      ),
    );
    expect(titles).toEqual(
      new Set([
        "Request submitted",
        "Decision recorded",
        "Request dispatched",
        "Receipt recorded",
      ]),
    );
  });
});
