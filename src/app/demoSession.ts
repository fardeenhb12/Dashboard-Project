// The demo has no authentication. The acting actor is a UI choice that persists
// for the session; the server-side story is out of scope (request-workflow §2).

import { useSyncExternalStore } from "react";
import { actorById, defaultActorId } from "../data/actors";
import { createCatalogStore } from "../data/catalogStore";
import { createRequestStore } from "../data/requestStore";
import { createSettingsStore } from "../data/settingsStore";
import type { Actor } from "../domain/access";

export const DEMO_ACTOR_STORAGE_KEY = "stationery.demoActor.v1";
const DEMO_SESSION_EVENT = "app:demo-session";
let sessionVersion = 0;

function notifyDemoSession(): void {
  sessionVersion += 1;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DEMO_SESSION_EVENT));
  }
}

function subscribeDemoSession(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(DEMO_SESSION_EVENT, onStoreChange);
  return () => window.removeEventListener(DEMO_SESSION_EVENT, onStoreChange);
}

export function useDemoSessionVersion(): number {
  return useSyncExternalStore(
    subscribeDemoSession,
    () => sessionVersion,
    () => 0,
  );
}

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function actorOrThrow(id: string): Actor {
  const actor = actorById(id);
  if (actor === null) throw new Error(`Unknown demo actor: ${id}`);
  return actor;
}

/** The stored actor when it still sits at this office, else that office's default. */
export function currentActor(officeId: string): Actor {
  const storedId = storage()?.getItem(DEMO_ACTOR_STORAGE_KEY) ?? null;
  const stored = storedId === null ? null : actorById(storedId);
  if (stored !== null && stored.officeId === officeId) return stored;
  return actorOrThrow(defaultActorId(officeId) || defaultActorId("admin"));
}

export function setCurrentActorId(id: string): void {
  storage()?.setItem(DEMO_ACTOR_STORAGE_KEY, id);
  notifyDemoSession();
}

/** Restores the request fixtures and drops the chosen actor. */
export function resetDemoData(): void {
  storage()?.removeItem(DEMO_ACTOR_STORAGE_KEY);
  createRequestStore().reset();
  createCatalogStore().reset();
  createSettingsStore().reset();
  notifyDemoSession();
}
