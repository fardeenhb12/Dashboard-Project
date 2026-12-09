import type { Office, OfficeContext, OfficeRole } from "../domain/officeDashboard";
import { ZONES } from "./zones";

export const OFFICES: Office[] = ZONES.flatMap((zone) => [
  { ...zone, role: "zone" as const, parentId: "admin" },
  ...[1, 2].map((number) => ({
    id: `branch-${zone.id.slice(5)}-${number}`,
    name: `${zone.name.replace(" Zone", "")} Branch ${number}`,
    role: "branch" as const,
    parentId: zone.id,
  })),
]);

export function officeName(id: string): string {
  return id === "admin"
    ? "Admin Office"
    : (OFFICES.find((office) => office.id === id)?.name ?? id);
}

export function resolveOfficeContext(
  role: OfficeRole,
  officeId?: string | null,
  branchStockTracking = false,
): OfficeContext {
  if (role !== "zone" && role !== "branch") throw new Error("Unknown office role");
  const office =
    OFFICES.find((candidate) => candidate.id === officeId && candidate.role === role) ??
    OFFICES.find((candidate) => candidate.role === role)!;
  return {
    role,
    officeId: office.id,
    branchStockTracking: role === "branch" && branchStockTracking,
  };
}
