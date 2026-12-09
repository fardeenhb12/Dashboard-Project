import { Link } from "./app/Link";
import { isListRoute } from "./app/listRoutes";
import { useLocation } from "./app/location";
import type { DashboardRepository } from "./domain/dashboard";
import type { InventoryRepository } from "./domain/inventory";
import { DashboardPage } from "./routes/DashboardPage";
import { InventoryPage } from "./routes/InventoryPage";
import { ListPage } from "./routes/ListPage";

export interface AppProps {
  repository?: DashboardRepository;
  inventoryRepository?: InventoryRepository;
  now?: () => Date;
}

export default function App({ repository, inventoryRepository, now }: AppProps = {}) {
  const { pathname } = useLocation();

  if (pathname === "/") {
    return <DashboardPage repository={repository} now={now} />;
  }

  if (pathname === "/inventory") {
    return <InventoryPage repository={inventoryRepository} now={now} />;
  }

  if (isListRoute(pathname)) {
    return <ListPage route={pathname} />;
  }

  return (
    <main className="page-shell">
      <h1>Page not found</h1>
      <p className="empty-state">The requested route does not exist.</p>
      <Link to="/">Back to dashboard</Link>
    </main>
  );
}
