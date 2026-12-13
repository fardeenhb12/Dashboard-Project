import { expect, test } from "vitest";
import { actorById } from "../data/actors";
import { directoryActors, directoryOffices } from "./directory";
import type { Actor } from "./access";

function actor(id: string): Actor {
  const match = actorById(id);
  if (match === null) throw new Error(`missing fixture actor: ${id}`);
  return match;
}

test("a branch actor sees only their own branch and its people", () => {
  const requester = actor("br_requester-branch-north-1-1");
  const offices = directoryOffices(requester);
  expect(offices.map((office) => office.id)).toEqual(["branch-north-1"]);
  const people = directoryActors(requester);
  expect(people.length).toBeGreaterThan(0);
  expect(people.every((person) => person.officeId === "branch-north-1")).toBe(true);
});

test("a zone actor sees their zone plus its branches", () => {
  const approver = actor("zone_approver-zone-north-1");
  const ids = directoryOffices(approver).map((office) => office.id);
  expect(ids).toEqual(["zone-north", "branch-north-1", "branch-north-2"]);
  const people = directoryActors(approver);
  expect(new Set(people.map((person) => person.officeId))).toEqual(
    new Set(["zone-north", "branch-north-1", "branch-north-2"]),
  );
});

test("an admin actor sees every office and every person", () => {
  const admin = actor("admin_inv_manager-admin-1");
  expect(directoryOffices(admin).length).toBeGreaterThan(3);
  expect(directoryActors(admin).length).toBeGreaterThan(3);
  expect(directoryActors(admin).some((person) => person.officeId === "branch-north-1")).toBe(
    true,
  );
});

test("an admin viewer also sees the Admin Office and the people who work there", () => {
  const admin = actor("admin_inv_manager-admin-1");
  const adminOffice = directoryOffices(admin).find((office) => office.id === "admin");
  expect(adminOffice).toMatchObject({ name: "Admin Office", level: "admin", parentName: null });
  expect(adminOffice?.people).toBeGreaterThan(0);
  expect(directoryActors(admin).some((person) => person.officeId === "admin")).toBe(true);
});

test("rows state the level, parent name, and headcount", () => {
  const admin = actor("admin_inv_manager-admin-1");
  const branch = directoryOffices(admin).find((office) => office.id === "branch-north-1");
  expect(branch).toMatchObject({ level: "branch", parentName: "North Zone" });
  const zone = directoryOffices(admin).find((office) => office.id === "zone-north");
  expect(zone).toMatchObject({ level: "zone", parentName: "Admin Office" });
});

test("a global role sees every office and every person", () => {
  const auditor = actor("auditor-admin-1");
  expect(directoryOffices(auditor)).toEqual(directoryOffices(actor("sys_admin-admin-1")));
});
