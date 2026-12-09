// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("./app.css", import.meta.url), "utf8");

function contrast(a: string, b: string): number {
  const channel = (hex: string, index: number) => parseInt(hex.slice(index, index + 2), 16) / 255;
  const linear = (value: number) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((index) => linear(channel(hex, index)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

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

  test("keeps the rail first in source order and moves it beside transactions at 1280px", () => {
    expect(css).not.toMatch(/\.panel-slot-side\s*\{[^}]*order:\s*-1/);
    expect(css).toMatch(
      /@media\s*\(min-width:\s*1280px\)\s*\{[\s\S]*?grid-template-columns:\s*2fr\s+1fr/,
    );
    expect(css).toMatch(
      /@media\s*\(min-width:\s*1280px\)\s*\{[\s\S]*?\.panel-slot-side\s*\{[\s\S]*?order:\s*1/,
    );
  });

  test("form control boundaries meet 3:1 against the surface", () => {
    const control = css.match(/--control-border:\s*(#[0-9a-f]{6})/i)?.[1];
    const surface = css.match(/--surface:\s*(#[0-9a-f]{6})/i)?.[1];
    expect(control).toBeDefined();
    expect(surface).toBeDefined();
    expect(contrast(control!, surface!)).toBeGreaterThanOrEqual(3);
    expect(css).toMatch(/\.btn\s*\{[^}]*border:\s*1px\s+solid\s+var\(--control-border\)/);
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
