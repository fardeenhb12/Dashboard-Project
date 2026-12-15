import { Fragment } from "react";
import { useDemoSessionVersion } from "./app/demoSession";
import { AppHeader } from "./components/AppHeader";
import { DemoNavigation } from "./components/DemoNavigation";
import { Link } from "./app/Link";
import { useLocation } from "./app/location";
import type { DashboardRepository } from "./domain/dashboard";
import type { InventoryRepository } from "./domain/inventory";
import type { OfficeDashboardRepository } from "./domain/officeDashboard";
import { ApprovalDetailPage } from "./routes/ApprovalDetailPage";
import { AdjustmentsPage } from "./routes/AdjustmentsPage";
import { ApprovalQueuePage } from "./routes/ApprovalQueuePage";
import { DashboardPage } from "./routes/DashboardPage";
import { InventoryPage } from "./routes/InventoryPage";
import { CatalogAdminPage } from "./routes/CatalogAdminPage";
import { DirectoryPage } from "./routes/DirectoryPage";
import { LedgerListPage } from "./routes/LedgerListPage";
import { NewRequestPage } from "./routes/NewRequestPage";
import { RequestsListPage } from "./routes/RequestsListPage";
import { NotificationsPage } from "./routes/NotificationsPage";
import { OfficeDashboardPage } from "./routes/OfficeDashboardPage";
import { ReceiptPage } from "./routes/ReceiptPage";
import { ReportsPage } from "./routes/ReportsPage";
import { PurchasesPage } from "./routes/PurchasesPage";
import { SettingsPage } from "./routes/SettingsPage";
import { StockCountsPage } from "./routes/StockCountsPage";
import { TransfersListPage } from "./routes/TransfersListPage";

export interface AppProps {
  repository?: DashboardRepository;
  inventoryRepository?: InventoryRepository;
  officeRepository?: OfficeDashboardRepository;
  now?: () => Date;
}

export default function App({
  repository,
  inventoryRepository,
  officeRepository,
  now,
}: AppProps = {}) {
  const { pathname } = useLocation();
  const sessionVersion = useDemoSessionVersion();

  let page;
  if (pathname === "/") {
    page = <DashboardPage repository={repository} now={now} />;
  } else if (pathname === "/zone" || pathname === "/branch") {
    page = (
      <OfficeDashboardPage
        role={pathname === "/zone" ? "zone" : "branch"}
        repository={officeRepository}
        now={now}
      />
    );
  } else if (pathname === "/inventory") {
    page = <InventoryPage repository={inventoryRepository} now={now} />;
  } else if (pathname === "/requests/new") {
    page = <NewRequestPage repository={inventoryRepository} now={now} />;
  } else if (pathname === "/catalog") {
    page = <CatalogAdminPage now={now} />;
  } else if (pathname === "/adjustments") {
    page = <AdjustmentsPage />;
  } else if (pathname === "/directory") {
    page = <DirectoryPage />;
  } else if (pathname === "/reports") {
    page = <ReportsPage now={now} />;
  } else if (pathname === "/purchases") {
    page = <PurchasesPage now={now} />;
  } else if (pathname === "/stock-counts") {
    page = <StockCountsPage />;
  } else if (pathname === "/settings") {
    page = <SettingsPage />;
  } else if (pathname === "/notifications") {
    page = <NotificationsPage />;
  } else if (pathname === "/approvals") {
    page = <ApprovalQueuePage />;
  } else if (pathname.startsWith("/approvals/")) {
    const requestId = decodeURIComponent(pathname.slice("/approvals/".length));
    page = <ApprovalDetailPage key={requestId} requestId={requestId} now={now} />;
  } else if (pathname.startsWith("/receipts/")) {
    const requestId = decodeURIComponent(pathname.slice("/receipts/".length));
    page = <ReceiptPage key={requestId} requestId={requestId} now={now} />;
  } else if (pathname === "/requests") {
    page = <RequestsListPage />;
  } else if (pathname === "/transfers") {
    page = <TransfersListPage />;
  } else if (pathname === "/ledger") {
    page = <LedgerListPage />;
  } else
    page = (
      <main className="page-shell">
        <h1>Page not found</h1>
        <p className="empty-state">The requested route does not exist.</p>
        <Link to="/">Back to dashboard</Link>
      </main>
    );
  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <AppHeader />
      <div className="app-main">
        <DemoNavigation />
        <div id="main-content" className="app-route" tabIndex={-1}>
          <Fragment key={sessionVersion}>{page}</Fragment>
        </div>
      </div>
    </div>
  );
}
