import { describe, expect, test } from "vitest";
import { createDashboardFixture } from "../data/dashboardFixture";
import { itemCategory } from "../data/itemCatalog";
import { isItemCategory, ITEM_CATEGORIES } from "./item";

describe("item categories", () => {
  test("the fixed list matches the BRD's seven categories", () => {
    expect(ITEM_CATEGORIES).toEqual([
      "Paper and notebooks",
      "Pens and pencils",
      "Printing supplies",
      "Files and folders",
      "Desk accessories",
      "Office consumables",
      "Other",
    ]);
    expect(new Set(ITEM_CATEGORIES).size).toBe(7);
  });

  test("guards the value", () => {
    for (const category of ITEM_CATEGORIES) {
      expect(isItemCategory(category)).toBe(true);
    }
    expect(isItemCategory("pens")).toBe(false);
    expect(isItemCategory("")).toBe(false);
  });

  test("every fixture item carries a valid category", () => {
    for (const item of createDashboardFixture(new Date("2026-12-10T00:00:00Z")).items) {
      expect(isItemCategory(item.category ?? ""), item.id).toBe(true);
    }
  });

  test("the catalog exposes a category and falls back to Other", () => {
    expect(itemCategory("item-paper")).toBe("Paper and notebooks");
    expect(itemCategory("not-a-real-item")).toBe("Other");
  });
});
