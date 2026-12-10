// Item categories from BRD §6.2. Fixed list so report filters cannot sprout
// near-duplicates the way free text would.

export const ITEM_CATEGORIES = [
  "Paper and notebooks",
  "Pens and pencils",
  "Printing supplies",
  "Files and folders",
  "Desk accessories",
  "Office consumables",
  "Other",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export function isItemCategory(value: string): value is ItemCategory {
  return (ITEM_CATEGORIES as readonly string[]).includes(value);
}
