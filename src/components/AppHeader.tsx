import { Link } from "../app/Link";
import { useLocation } from "../app/location";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/inventory", label: "Inventory" },
  { href: "/catalog", label: "Catalog" },
  { href: "/adjustments", label: "Adjustments" },
  { href: "/purchases", label: "Purchases" },
  { href: "/stock-counts", label: "Stock counts" },
  { href: "/directory", label: "Directory" },
  { href: "/requests", label: "Requests" },
  { href: "/reports", label: "Reports" },
  { href: "/transfers", label: "Transfers" },
  { href: "/ledger", label: "Ledger" },
  { href: "/settings", label: "Settings" },
];

export function AppHeader() {
  const { pathname } = useLocation();
  const current =
    pathname.startsWith("/reports")
      ? "/reports"
      : pathname.startsWith("/approvals") || pathname.startsWith("/receipts")
      ? "/requests"
      : pathname === "/requests" || pathname.startsWith("/requests/")
        ? "/requests"
        : pathname;

  return (
    <header className="app-header">
      <div className="page-shell app-header-inner">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span>
            <strong>Stationery Ops</strong>
            <span className="brand-sub">Central inventory &amp; requests</span>
          </span>
        </div>
        <nav className="app-nav" aria-label="Sections">
          {NAV.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              aria-current={current === item.href ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <p className="rail-note">Synthetic demo · no real office data</p>
      </div>
    </header>
  );
}
