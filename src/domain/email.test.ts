import { describe, expect, test } from "vitest";
import { createMockEmailTransport, emailFor } from "./email";
import type { RequestNotification } from "./notifications";

const NOTICE: RequestNotification = {
  id: "event-7",
  requestId: "req-42",
  reference: "BR-2026-0042",
  officeId: "zone-north",
  at: "2026-12-13T06:00:00.000Z",
  title: "Request submitted",
};

describe("email adapter", () => {
  test("builds a deterministic message from a notice", () => {
    expect(emailFor(NOTICE)).toEqual({
      id: "email-event-7",
      to: "zone-north@demo.test",
      subject: "Request submitted · BR-2026-0042",
      body: "Request BR-2026-0042 changed at 2026-12-13T06:00:00.000Z. Open the dashboard for details.",
      at: "2026-12-13T06:00:00.000Z",
    });
  });

  test("the mock transport records sends and returns a copy", () => {
    const transport = createMockEmailTransport();
    expect(transport.sent()).toEqual([]);

    transport.send(emailFor(NOTICE));

    const sent = transport.sent();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("zone-north@demo.test");
    sent.pop();
    expect(transport.sent()).toHaveLength(1);
  });
});
