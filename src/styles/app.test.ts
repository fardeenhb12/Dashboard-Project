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
});
