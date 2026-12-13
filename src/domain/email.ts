// Email delivery behind the in-app notices. The demo ships a mock transport
// only: messages are built from notices and collected in memory, nothing
// leaves the browser, and no provider is wired.

import type { RequestNotification } from "./notifications";

export interface EmailMessage {
  id: string;
  to: string;
  subject: string;
  body: string;
  at: string;
}

export interface EmailTransport {
  send(message: EmailMessage): void;
}

export function emailFor(notice: RequestNotification): EmailMessage {
  return {
    id: `email-${notice.id}`,
    to: `${notice.officeId}@demo.test`,
    subject: `${notice.title} · ${notice.reference}`,
    body: `Request ${notice.reference} changed at ${notice.at}. Open the dashboard for details.`,
    at: notice.at,
  };
}

export function createMockEmailTransport(): EmailTransport & {
  sent(): EmailMessage[];
} {
  const messages: EmailMessage[] = [];
  return {
    send(message) {
      messages.push(message);
    },
    sent: () => [...messages],
  };
}
