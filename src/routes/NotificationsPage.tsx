import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { OFFICES, officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";
import { createSettingsStore } from "../data/settingsStore";
import { createMockEmailTransport, emailFor, type EmailMessage } from "../domain/email";
import { notificationsFor } from "../domain/notifications";

function officeFor(search: string, pathname: string): string {
  const params = new URLSearchParams(search);
  if (params.get("role") === "admin") return "admin";
  return (
    contextFromLocation(pathname, search)?.officeId ??
    OFFICES.find((office) => office.role === "zone")?.id ??
    "zone-north"
  );
}

export function NotificationsPage() {
  const { pathname, search } = useLocation();
  const officeId = officeFor(search, pathname);
  const actor = currentActor(officeId);
  const [store] = useState(() => createRequestStore());
  const [settings] = useState(() => createSettingsStore().get());
  const notices = notificationsFor(actor, store.listRequests());
  const [transport] = useState(() => createMockEmailTransport());
  const [outbox, setOutbox] = useState<EmailMessage[]>([]);

  function sendMockEmails(): void {
    for (const notice of notices) transport.send(emailFor(notice));
    setOutbox(transport.sent());
  }

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Notices</h1>
          <p>{officeName(officeId)} · in-app events · synthetic data</p>
        </div>
        <Link className="btn" to="/requests">
          Back to requests
        </Link>
      </header>

      <section className="panel">
        {notices.length === 0 && (
          <p className="empty-state">No notices for this office.</p>
        )}
        {notices.length > 0 && (
          <ul aria-label="Notices">
            {notices.map((notice) => (
              <li key={notice.id}>
                <p>
                  <strong>{notice.title}</strong> · {notice.reference} ·{" "}
                  {notice.at.slice(0, 16).replace("T", " ")} UTC
                </p>
                <Link to={`/approvals/${notice.requestId}?role=zone&office=${notice.officeId}`}>
                  Open request
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel" aria-labelledby="email-delivery">
        <h2 id="email-delivery">Email delivery (mock)</h2>
        {!settings.emailNotifications ? (
          <p className="empty-state">
            Email notifications are off. Turn them on in Settings.
          </p>
        ) : (
          <>
            <p className="empty-state">
              Mock transport only: one email per notice, nothing leaves the browser.
            </p>
            <div className="button-row">
              <button type="button" className="btn" onClick={sendMockEmails}>
                Send {notices.length} mock email{notices.length === 1 ? "" : "s"}
              </button>
            </div>
            {outbox.length === 0 ? null : (
              <ul aria-label="Mock email outbox">
                {outbox.map((message) => (
                  <li key={message.id}>
                    <p>
                      <strong>{message.subject}</strong> · to {message.to}
                    </p>
                    <p>{message.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </main>
  );
}
