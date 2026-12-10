import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export type ReportCell = string | number | boolean | null | undefined;

export interface StructuredReportInput {
  title: string;
  subtitle: string;
  periodLabel: string;
  generatedAt: string;
  sheetName: string;
  headers: string[];
  rows: ReportCell[][];
  summaryPairs: Array<[string, string | number]>;
}

const FORMULA_TRIGGER_REGEX = /^[=+\-@\t\r]/;

export function sanitizeSpreadsheetCell(value: ReportCell): string | number | boolean {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "boolean") return value;
  const text = String(value);
  if (FORMULA_TRIGGER_REGEX.test(text)) {
    return `'${text}`;
  }
  return text;
}

function escapeCsvField(value: ReportCell): string {
  const safe = sanitizeSpreadsheetCell(value);
  const raw = String(safe);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function generateCsvReport(input: {
  headers: string[];
  rows: ReportCell[][];
}): Buffer {
  const lines: string[] = [];
  lines.push(input.headers.map(escapeCsvField).join(","));
  for (const row of input.rows) {
    lines.push(row.map(escapeCsvField).join(","));
  }
  // UTF-8 BOM ensures Excel opens Unicode/Kanji cleanly without garbling
  const content = `\uFEFF${lines.join("\r\n")}\r\n`;
  return Buffer.from(content, "utf8");
}

export async function generateXlsxReport(
  input: StructuredReportInput,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Hikaru Bouken Admin";
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet("Summary");
  summarySheet.columns = [
    { header: "Metric", key: "metric", width: 28 },
    { header: "Value", key: "value", width: 42 },
  ];
  summarySheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  summarySheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" },
  };
  summarySheet.addRow({ metric: "Report Title", value: sanitizeSpreadsheetCell(input.title) });
  summarySheet.addRow({ metric: "Period", value: sanitizeSpreadsheetCell(input.periodLabel) });
  summarySheet.addRow({ metric: "Generated At", value: sanitizeSpreadsheetCell(input.generatedAt) });
  for (const [k, v] of input.summaryPairs) {
    summarySheet.addRow({ metric: sanitizeSpreadsheetCell(k), value: sanitizeSpreadsheetCell(v) });
  }

  const safeSheetName = input.sheetName.slice(0, 31).replace(/[\\/*?:[\]]/g, "_");
  const dataSheet = workbook.addWorksheet(safeSheetName);

  dataSheet.columns = input.headers.map((header, idx) => {
    const maxLen = Math.max(
      header.length,
      ...input.rows.slice(0, 100).map((r) => String(r[idx] ?? "").length),
    );
    return {
      header: String(sanitizeSpreadsheetCell(header)),
      key: `col_${idx}`,
      width: Math.min(Math.max(maxLen + 4, 14), 40),
    };
  });

  const headerRow = dataSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF111827" },
  };

  for (const row of input.rows) {
    dataSheet.addRow(row.map(sanitizeSpreadsheetCell));
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generatePdfReport(input: StructuredReportInput): Buffer {
  const orientation = input.headers.length > 6 ? "landscape" : "portrait";
  const doc = new jsPDF({ orientation, unit: "pt", format: "a4" });

  // Hikaru Bouken Neo-Tokyo Header Bar
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 64, "F");
  doc.setFillColor(225, 6, 0);
  doc.rect(0, 61, 140, 3, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(`HIKARU BOUKEN // ${input.title}`, 36, 30);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${input.subtitle}  |  Period: ${input.periodLabel}  |  Generated: ${input.generatedAt}`,
    36,
    47,
  );

  // Summary Metrics Strip
  let currentY = 86;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  const summaryText = input.summaryPairs
    .map(([label, val]) => `${label}: ${val}`)
    .join("   |   ");
  doc.text(summaryText, 36, currentY);
  currentY += 16;

  autoTable(doc, {
    startY: currentY,
    head: [input.headers.map((h) => String(sanitizeSpreadsheetCell(h)))],
    body: input.rows.map((r) => r.map((cell) => String(sanitizeSpreadsheetCell(cell)))),
    styles: {
      fontSize: 8,
      cellPadding: 4,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 36, right: 36 },
  });

  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}

export function maskEmailForReport(email: string | null | undefined): string {
  if (!email) return "\u2014";
  const parts = email.split("@");
  if (parts.length !== 2) return "***";
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}
