import { useSyncExternalStore } from "react";

export type DashboardRoute = "/inventory" | "/requests" | "/transfers" | "/ledger";

export interface LocationSnapshot {
  pathname: string;
  search: string;
}

const NAVIGATE_EVENT = "app:navigate";
const BASE_PATH = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");

let cachedHref = "";
let cachedSnapshot: LocationSnapshot = { pathname: "/", search: "" };

export function withBase(to: string): string {
  if (BASE_PATH === "" || !to.startsWith("/")) return to;
  if (
    to === BASE_PATH ||
    to.startsWith(`${BASE_PATH}/`) ||
    to.startsWith(`${BASE_PATH}?`)
  ) {
    return to;
  }
  return to === "/" ? `${BASE_PATH}/` : `${BASE_PATH}${to}`;
}

function stripBase(pathname: string): string {
  if (
    BASE_PATH !== "" &&
    (pathname === BASE_PATH || pathname.startsWith(`${BASE_PATH}/`))
  ) {
    return pathname.slice(BASE_PATH.length) || "/";
  }
  return pathname || "/";
}

function readHref(): string {
  return stripBase(window.location.pathname) + window.location.search;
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
  const target = withBase(to);
  if (options?.replace) {
    window.history.replaceState(null, "", target);
  } else {
    window.history.pushState(null, "", target);
  }
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

export function resetLocation(to = "/"): void {
  window.history.replaceState(null, "", withBase(to));
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}
