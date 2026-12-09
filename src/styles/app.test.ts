// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("./app.css", import.meta.url), "utf8");

describe("dashboard layout breakpoints", () => {
  test("defines 1, 2, and 4 cards per row across mobile, tablet, and desktop", () => {
    expect(css).toMatch(/--cards-per-row:\s*1/);
    expect(css).toMatch(
      /@media\s*\(min-width:\s*768px\)\s*\{[\s\S]*?--cards-per-row:\s*2/,
    );
    expect(css).toMatch(
      /@media\s*\(min-width:\s*1280px\)\s*\{[\s\S]*?--cards-per-row:\s*4/,
    );
  });

  test("places the attention rail first on mobile and beside transactions at 1280px", () => {
    expect(css).toMatch(/\.panel-slot-side\s*\{[\s\S]*?order:\s*-1/);
    expect(css).toMatch(
      /@media\s*\(min-width:\s*1280px\)\s*\{[\s\S]*?grid-template-columns:\s*2fr\s+1fr/,
    );
  });

  test("keeps a 3px focus ring and never removes an outline without replacing it", () => {
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*3px\s+solid/);
    for (const rule of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if (/outline:\s*(none|0)\b/.test(rule[2])) {
        expect(rule[2]).toMatch(/box-shadow|border/);
      }
    }
  });

  test("collapses the transactions table to item and quantity below 768px", () => {
    const mobile =
      css.match(/@media\s*\(max-width:\s*767px\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(mobile).not.toBe("");
    expect(mobile).toMatch(
      /\.transactions-table\s+\.col-date[\s\S]*?\.col-zone[\s\S]*?\.col-direction[\s\S]*?display:\s*none/,
    );
    expect(mobile).not.toMatch(/\.col-item[^{]*\{[^}]*display:\s*none/);
    expect(mobile).not.toMatch(/\.col-quantity[^{]*\{[^}]*display:\s*none/);
    expect(mobile).toMatch(/\.cell-detail[\s\S]*?display:\s*block/);
  });
});
