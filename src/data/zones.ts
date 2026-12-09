import type { ZoneFilter } from "../domain/dashboard";

export interface Zone {
  id: string;
  name: string;
}

export const ZONES: Zone[] = [
  { id: "zone-north", name: "North Zone" },
  { id: "zone-south", name: "South Zone" },
];

export function zoneName(zoneId: string | null): string {
  if (zoneId === null) return "Central";
  const match = ZONES.find((zone) => zone.id === zoneId);
  return match ? match.name : zoneId;
}

export function zoneLabel(zone: ZoneFilter | string): string {
  if (zone === "all") return "All zones";
  if (zone === "unassigned") return "Unassigned";
  return zoneName(zone);
}
