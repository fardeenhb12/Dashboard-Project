// Minimal CSV serialiser for the report screens: one header row, quoted cells.

export type CsvCell = string | number | null;

export function toCsv(columns: string[], rows: CsvCell[][]): string {
  const escape = (cell: CsvCell): string => {
    if (cell === null) return "";
    const text = String(cell);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [columns, ...rows].map((row) => row.map(escape).join(",")).join("\n");
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
