import { Link } from "./app/Link";
import { isListRoute } from "./app/listRoutes";
import { useLocation } from "./app/location";
import type { DashboardRepository } from "./domain/dashboard";
import { DashboardPage } from "./routes/DashboardPage";
import { ListPage } from "./routes/ListPage";
import { DemoNavigation } from "./components/DemoNavigation";
import { OfficeDashboardPage } from "./routes/OfficeDashboardPage";
import type { OfficeDashboardRepository } from "./domain/officeDashboard";

export interface AppProps {
  repository?: DashboardRepository;
  now?: () => Date;
  officeRepository?: OfficeDashboardRepository;
}

export default function App({ repository, officeRepository, now }: AppProps = {}) {
  const { pathname } = useLocation();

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
  } else if (isListRoute(pathname)) {
    page = <ListPage route={pathname} />;
  } else
    page = (
      <main className="page-shell">
        <h1>Page not found</h1>
        <p className="empty-state">The requested route does not exist.</p>
        <Link to="/">Back to dashboard</Link>
      </main>
    );
  return (
    <>
      <DemoNavigation />
      {page}
    </>
  );
}
