import { beforeEach, describe, expect, test } from "vitest";
import { defaultActorId } from "../data/actors";
import { DEFAULT_REQUEST_STORAGE_KEY, createRequestStore } from "../data/requestStore";
import {
  DEMO_ACTOR_STORAGE_KEY,
  currentActor,
  resetDemoData,
  setCurrentActorId,
} from "./demoSession";

beforeEach(() => {
  window.localStorage.clear();
});

describe("demo session", () => {
  test("starts on the default actor for the office", () => {
    expect(currentActor("branch-north-1").id).toBe(defaultActorId("branch-north-1"));
    expect(currentActor("admin").id).toBe(defaultActorId("admin"));
  });

  test("remembers the chosen actor for the demo session", () => {
    const target = defaultActorId("zone-north");
    setCurrentActorId(target);
    expect(window.localStorage.getItem(DEMO_ACTOR_STORAGE_KEY)).toBe(target);
    expect(currentActor("zone-north").id).toBe(target);
  });

  test("falls back when the stored actor belongs to another office", () => {
    setCurrentActorId(defaultActorId("zone-north"));
    expect(currentActor("branch-south-1").id).toBe(defaultActorId("branch-south-1"));
  });

  test("reset clears the actor and restores the request fixtures", () => {
    setCurrentActorId(defaultActorId("admin"));
    window.localStorage.setItem(DEFAULT_REQUEST_STORAGE_KEY, "{\"requests\":[]}");

    resetDemoData();

    expect(window.localStorage.getItem(DEMO_ACTOR_STORAGE_KEY)).toBeNull();
    const restored = createRequestStore().listRequests();
    expect(restored.length).toBeGreaterThanOrEqual(13);
  });
});
