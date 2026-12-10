import { describe, expect, test } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  test("writes a header row and quotes unsafe cells", () => {
    const csv = toCsv(
      ["Item", "Qty"],
      [
        ["A4 Paper", 12],
        ['Tape "clear", 18mm', 3],
      ],
    );
    expect(csv).toBe('Item,Qty\nA4 Paper,12\n"Tape ""clear"", 18mm",3');
  });

  test("renders null as an empty cell", () => {
    expect(toCsv(["a"], [[null]])).toBe("a\n");
  });
});
