import { useSyncExternalStore } from "react";

export type DashboardRoute = "/inventory" | "/requests" | "/transfers" | "/ledger";

export interface LocationSnapshot {
  pathname: string;
  search: string;
}

const NAVIGATE_EVENT = "app:navigate";

let cachedHref = "";
let cachedSnapshot: LocationSnapshot = { pathname: "/", search: "" };

function readHref(): string {
  return window.location.pathname + window.location.search;
}

function getSnapshot(): LocationSnapshot {
  const href = readHref();
  if (href !== cachedHref) {
    cachedHref = href;
    const queryIndex = href.indexOf("?");
    cachedSnapshot =
      queryIndex === -1
        ? { pathname: href, search: "" }
        : {
            pathname: href.slice(0, queryIndex),
            search: href.slice(queryIndex),
          };
  }
  return cachedSnapshot;
}

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener("popstate", onStoreChange);
  window.addEventListener(NAVIGATE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("popstate", onStoreChange);
    window.removeEventListener(NAVIGATE_EVENT, onStoreChange);
  };
}

export function useLocation(): LocationSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function navigate(to: string, options?: { replace?: boolean }): void {
  if (options?.replace) {
    window.history.replaceState(null, "", to);
  } else {
    window.history.pushState(null, "", to);
  }
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

export function resetLocation(to = "/"): void {
  window.history.replaceState(null, "", to);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}
