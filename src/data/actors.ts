// Demo actors from docs/specs/request-workflow.md §3. Two people per role per
// office, so a second actor can always exercise no-self-approval. Grants are off
// by default (OD-1); nothing here implies approveBeyondAvailableStock.

import type { Actor, DemoRole } from "../domain/access";
import { OFFICES, officeName } from "./offices";

const NAMES = [
  "Ayesha Rahman",
  "Bilal Hossain",
  "Chitra Das",
  "Dev Malhotra",
  "Elif Kaya",
  "Farid Alam",
  "Gita Roy",
  "Hasan Ali",
  "Ishita Sen",
  "Jamil Uddin",
  "Kabir Singh",
  "Lina Chowdhury",
  "Mira Patel",
  "Nabil Haque",
  "Omar Faruq",
  "Priya Nair",
];

const ROLE_LABELS: Record<DemoRole, string> = {
  br_requester: "Branch Requester",
  br_receiver: "Branch Receiver",
  zone_approver: "Zone Approver",
  zone_inv_manager: "Zone Inventory Manager",
  admin_approver: "Admin Approver",
  admin_inv_manager: "Admin Inventory Manager",
  auditor: "Auditor",
  sys_admin: "System Administrator",
};

export function roleLabel(role: DemoRole): string {
  return ROLE_LABELS[role];
}

const ROLES_BY_OFFICE: Record<string, readonly DemoRole[]> = {
  branch: ["br_requester", "br_receiver"],
  zone: ["zone_approver", "zone_inv_manager"],
};

const ADMIN_ROLES: readonly DemoRole[] = [
  "admin_approver",
  "admin_inv_manager",
  "auditor",
  "sys_admin",
];

function buildActors(): Actor[] {
  const actors: Actor[] = [];
  let nameIndex = 0;

  function add(officeId: string, roles: readonly DemoRole[]): void {
    for (const role of roles) {
      for (let seat = 1; seat <= 2; seat += 1) {
        actors.push({
          id: `${role}-${officeId}-${seat}`,
          name: `${NAMES[nameIndex % NAMES.length]} · ${officeName(officeId)}`,
          role,
          officeId,
          approveBeyondAvailableStockAt: [],
        });
        nameIndex += 1;
      }
    }
  }

  for (const office of OFFICES) add(office.id, ROLES_BY_OFFICE[office.role] ?? []);
  add("admin", ADMIN_ROLES);
  return actors;
}

export const ACTORS: readonly Actor[] = buildActors();

export function actorsForOffice(officeId: string): Actor[] {
  return ACTORS.filter((actor) => actor.officeId === officeId);
}

export function actorById(id: string): Actor | null {
  return ACTORS.find((actor) => actor.id === id) ?? null;
}

export function defaultActorId(officeId: string): string {
  return actorsForOffice(officeId)[0]?.id ?? "";
}
