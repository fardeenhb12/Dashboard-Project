import { useEffect, useRef, type ReactNode } from "react";
import { filtersToQuery, isDefaultFilters, parseFilters } from "../app/dashboardFilters";
import { Link } from "../app/Link";
import { navigate, useLocation } from "../app/location";
import { contextFromLocation, officeDashboardHref } from "../app/officeView";
import { OFFICES, resolveOfficeContext } from "../data/offices";
import type { OfficeContext, OfficeRole } from "../domain/officeDashboard";

interface NavItem {
  href: string;
  label: string;
  officeScoped?: boolean;
  icon: ReactNode;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="nav-icon"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: "Overview",
    items: [
      {
        href: "/",
        label: "Dashboard",
        officeScoped: true,
        icon: (
          <Icon>
            <rect x="2" y="2" width="5" height="5" rx="1" />
            <rect x="9" y="2" width="5" height="3.5" rx="1" />
            <rect x="9" y="7.5" width="5" height="6.5" rx="1" />
            <rect x="2" y="9" width="5" height="5" rx="1" />
          </Icon>
        ),
      },
      {
        href: "/reports",
        label: "Reports",
        officeScoped: true,
        icon: (
          <Icon>
            <path d="M3 13V8M8 13V4M13 13V6" />
          </Icon>
        ),
      },
    ],
  },
  {
    heading: "Requests",
    items: [
      {
        href: "/requests",
        label: "Requests",
        officeScoped: true,
        icon: (
          <Icon>
            <rect x="3" y="2" width="10" height="12" rx="1.5" />
            <path d="M5.5 6h5M5.5 9h5" />
          </Icon>
        ),
      },
      {
        href: "/transfers",
        label: "Transfers",
        officeScoped: true,
        icon: (
          <Icon>
            <path d="M2.5 5.5h8.5l-2-2M13.5 10.5H5l2 2" />
          </Icon>
        ),
      },
      {
        href: "/notifications",
        label: "Notifications",
        officeScoped: true,
        icon: (
          <Icon>
            <path d="M4.2 10.5V6.8a3.8 3.8 0 1 1 7.6 0v3.7l1.2 1.5H3l1.2-1.5Z" />
            <path d="M6.8 13.5a1.2 1.2 0 0 0 2.4 0" />
          </Icon>
        ),
      },
    ],
  },
  {
    heading: "Stock",
    items: [
      {
        href: "/inventory",
        label: "Inventory",
        officeScoped: true,
        icon: (
          <Icon>
            <path d="M2.5 4.8 8 2l5.5 2.8v6.4L8 14l-5.5-2.8V4.8Z" />
            <path d="M2.5 4.8 8 7.6l5.5-2.8M8 7.6V14" />
          </Icon>
        ),
      },
      {
        href: "/ledger",
        label: "Ledger",
        officeScoped: true,
        icon: (
          <Icon>
            <path d="M3 4h10M3 8h10M3 12h7" />
          </Icon>
        ),
      },
      {
        href: "/stock-counts",
        label: "Stock counts",
        officeScoped: true,
        icon: (
          <Icon>
            <path d="M3 4.5h7M3 8h5M3 11.5h7M11.5 7l1.2 1.2L14.8 6" />
          </Icon>
        ),
      },
      {
        href: "/adjustments",
        label: "Adjustments",
        officeScoped: true,
        icon: (
          <Icon>
            <path d="M8 3v10M4.5 6.5h7M4.5 9.5h7" />
          </Icon>
        ),
      },
      {
        href: "/purchases",
        label: "Purchases",
        icon: (
          <Icon>
            <path d="M2.5 3.5h2l1.4 6.5h6.6l1.3-4.5H5.2" />
            <circle cx="6.5" cy="12.5" r="1" />
            <circle cx="11.5" cy="12.5" r="1" />
          </Icon>
        ),
      },
    ],
  },
  {
    heading: "Admin",
    items: [
      {
        href: "/catalog",
        label: "Catalog",
        icon: (
          <Icon>
            <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
            <path d="M5.5 6h5M5.5 9.5h3.5" />
          </Icon>
        ),
      },
      {
        href: "/directory",
        label: "Directory",
        icon: (
          <Icon>
            <circle cx="6.5" cy="5.5" r="2" />
            <path d="M2.5 13c.4-2 2-3 4-3s3.6 1 4 3M11.5 5.5a1.5 1.5 0 1 1 0 3M11.5 10.5c1.3.3 2.2 1.1 2.5 2.5" />
          </Icon>
        ),
      },
      {
        href: "/settings",
        label: "Settings",
        icon: (
          <Icon>
            <circle cx="8" cy="8" r="2" />
            <path d="M8 2.2v1.6M8 12.2v1.6M2.2 8h1.6M12.2 8h1.6M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9 11 5M5 11l-1.1 1.1" />
          </Icon>
        ),
      },
    ],
  },
];

const OFFICE_SCOPED_ROUTES = new Set([
  "/inventory",
  "/requests",
  "/transfers",
  "/notifications",
  "/ledger",
  "/reports",
  "/stock-counts",
  "/adjustments",
]);

function scopedNavHref(
  item: { href: string; officeScoped?: boolean },
  context: OfficeContext | null,
  filtersSearch: string,
): string {
  if (!context) {
    if (item.href === "/notifications") return "/notifications?role=admin";
    return item.href;
  }
  if (!item.officeScoped) return item.href;
  if (item.href === "/") {
    return officeDashboardHref(context, parseFilters(filtersSearch));
  }
  const params = new URLSearchParams({
    role: context.role,
    office: context.officeId,
  });
  if (item.href === "/inventory" && context.branchStockTracking) {
    params.set("stock", "on");
  }
  return `${item.href}?${params.toString()}`;
}

export function AppHeader() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const filters = parseFilters(search);
  const activeTier: "admin" | OfficeRole = context?.role ?? "admin";
  const navRef = useRef<HTMLElement | null>(null);

  const current =
    pathname === "/zone" || pathname === "/branch"
      ? "/"
      : pathname.startsWith("/reports")
        ? "/reports"
        : pathname.startsWith("/notifications")
          ? "/notifications"
          : pathname.startsWith("/approvals") || pathname.startsWith("/receipts")
            ? "/requests"
            : pathname === "/requests" || pathname.startsWith("/requests/")
              ? "/requests"
              : pathname;

  useEffect(() => {
    const activeLink = navRef.current?.querySelector<HTMLElement>(
      '[aria-current="page"]',
    );
    if (activeLink && typeof activeLink.scrollIntoView === "function") {
      activeLink.scrollIntoView({ inline: "nearest", block: "nearest" });
    }
  }, [current]);

  function switchTier(next: "admin" | OfficeRole) {
    if (next === "admin") {
      if (OFFICE_SCOPED_ROUTES.has(current)) {
        navigate(current === "/notifications" ? "/notifications?role=admin" : current);
        return;
      }
      const query = isDefaultFilters(filters) ? "" : `?${filtersToQuery(filters)}`;
      navigate(`/${query}`);
      return;
    }
    const currentOffice = OFFICES.find((office) => office.id === context?.officeId);
    const nextOfficeId =
      next === "zone"
        ? currentOffice?.parentId
        : OFFICES.find(
            (office) => office.role === "branch" && office.parentId === context?.officeId,
          )?.id;
    const nextContext = resolveOfficeContext(next, nextOfficeId);
    if (OFFICE_SCOPED_ROUTES.has(current)) {
      navigate(scopedNavHref({ href: current, officeScoped: true }, nextContext, search));
      return;
    }
    navigate(officeDashboardHref(nextContext, filters));
  }

  const workspaceLabel = context
    ? context.role === "zone"
      ? "Zone workspace"
      : "Branch workspace"
    : "Central inventory & requests";

  const logoHref = scopedNavHref({ href: "/", officeScoped: true }, context, search);

  return (
    <header className="app-header">
      <nav className="tier-rail" aria-label="Workspace tier switcher">
        <Link className="tier-logo" to={logoHref} aria-label="Stationery Ops home">
          SO
        </Link>
        <div className="tier-buttons">
          <button
            type="button"
            className="tier-btn"
            aria-label="Switch to Admin view"
            aria-pressed={activeTier === "admin"}
            title="Admin workspace"
            onClick={() => switchTier("admin")}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2.5" y="2.5" width="5.5" height="5.5" rx="1.2" />
              <rect x="10" y="2.5" width="5.5" height="5.5" rx="1.2" />
              <rect x="2.5" y="10" width="5.5" height="5.5" rx="1.2" />
              <rect x="10" y="10" width="5.5" height="5.5" rx="1.2" />
            </svg>
            <span className="tier-btn-text">Admin</span>
          </button>
          <button
            type="button"
            className="tier-btn"
            aria-label="Switch to Zone view"
            aria-pressed={activeTier === "zone"}
            title="Zone workspace"
            onClick={() => switchTier("zone")}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 2.5 15.5 6 9 9.5 2.5 6 9 2.5Z" />
              <path d="M2.5 9.2 9 12.7l6.5-3.5" />
              <path d="M2.5 12.4 9 15.9l6.5-3.5" />
            </svg>
            <span className="tier-btn-text">Zone</span>
          </button>
          <button
            type="button"
            className="tier-btn"
            aria-label="Switch to Branch view"
            aria-pressed={activeTier === "branch"}
            title="Branch workspace"
            onClick={() => switchTier("branch")}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 7.5h12v7.5H3V7.5Z" />
              <path d="M2.5 7.5 4.2 3.5h9.6l1.7 4" />
              <path d="M7 15v-4h4v4" />
            </svg>
            <span className="tier-btn-text">Branch</span>
          </button>
        </div>
      </nav>

      <div className="page-shell app-header-inner">
        <div className="brand">
          <span>
            <strong>Stationery Ops</strong>
            <span className="brand-sub">{workspaceLabel}</span>
          </span>
        </div>
        <nav ref={navRef} className="app-nav" aria-label="Sections">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className="nav-group">
              <p className="nav-group-label">{group.heading}</p>
              <div className="nav-group-links">
                {group.items.map((item) => (
                  <Link
                    key={item.href}
                    to={scopedNavHref(item, context, search)}
                    aria-current={current === item.href ? "page" : undefined}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <p className="rail-note">Synthetic demo · no real office data</p>
      </div>
    </header>
  );
}
