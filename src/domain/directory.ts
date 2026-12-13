// Read-only office and actor directory, scoped by the current demo actor with
// the same office rule as the rest of the app (see officeLevelForRole).

import { ACTORS } from "../data/actors";
import { OFFICES } from "../data/offices";
import { officeLevelForRole, type Actor } from "./access";

export type OfficeLevel = "admin" | "zone" | "branch";

export interface DirectoryOffice {
  id: string;
  name: string;
  level: OfficeLevel;
  parentName: string | null;
  people: number;
}

const ADMIN_OFFICE = {
  id: "admin",
  name: "Admin Office",
  level: "admin" as const,
  parentName: null,
};

export function directoryOffices(actor: Actor): DirectoryOffice[] {
  const level = officeLevelForRole(actor.role);
  const allowed =
    level === "all" || level === "admin"
      ? OFFICES
      : level === "zone"
        ? OFFICES.filter(
            (office) => office.id === actor.officeId || office.parentId === actor.officeId,
          )
        : OFFICES.filter((office) => office.id === actor.officeId);

  const rows: Array<Omit<DirectoryOffice, "people">> = [
    ...(level === "all" || level === "admin"
      ? [ADMIN_OFFICE]
      : []),
    ...allowed.map((office) => ({
      id: office.id,
      name: office.name,
      level: office.role,
      parentName: office.role === "zone" ? ADMIN_OFFICE.name : officeParentName(office.parentId),
    })),
  ];

  return rows.map((row) => ({
    ...row,
    people: ACTORS.filter((person) => person.officeId === row.id).length,
  }));
}

function officeParentName(id: string): string {
  return OFFICES.find((office) => office.id === id)?.name ?? id;
}

export function directoryActors(actor: Actor): Actor[] {
  const ids = new Set(directoryOffices(actor).map((office) => office.id));
  return ACTORS.filter((person) => ids.has(person.officeId));
}
