export type PresetType =
  | "today"
  | "last_7d"
  | "this_week"
  | "last_30d"
  | "this_month"
  | "last_90d"
  | "this_year"
  | "custom";

export type Granularity = "hour" | "day" | "month";

export const ALLOWED_ANALYTICS_PRESETS: PresetType[] = [
  "today",
  "last_7d",
  "this_week",
  "last_30d",
  "this_month",
  "last_90d",
  "this_year",
  "custom",
];

export function parseDateInput(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

export function resolveAnalyticsDateRange(
  preset: PresetType,
  fromParam: string | null,
  toParam: string | null,
) {
  const now = new Date();
  let start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  let granularity: Granularity = "day";
  let rangeLabel = "BULAN INI (MTD)";

  if (preset === "today") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    granularity = "hour";
    rangeLabel = "HARI INI (24H)";
  } else if (preset === "last_7d") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    granularity = "day";
    rangeLabel = "7 HARI TERAKHIR (7D)";
  } else if (preset === "this_week") {
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0, 0);
    granularity = "day";
    rangeLabel = "MINGGU INI (WTD)";
  } else if (preset === "last_30d") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
    granularity = "day";
    rangeLabel = "30 HARI TERAKHIR (30D)";
  } else if (preset === "last_90d") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89, 0, 0, 0, 0);
    granularity = "day";
    rangeLabel = "90 HARI TERAKHIR (90D)";
  } else if (preset === "this_year") {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    granularity = "month";
    rangeLabel = `TAHUN INI (${now.getFullYear()})`;
  } else if (preset === "custom") {
    const parsedFrom = parseDateInput(fromParam);
    const parsedTo = parseDateInput(toParam);
    if (parsedFrom && parsedTo) {
      const [first, second] = parsedFrom <= parsedTo ? [parsedFrom, parsedTo] : [parsedTo, parsedFrom];
      start = new Date(first.getFullYear(), first.getMonth(), first.getDate(), 0, 0, 0, 0);
      end = new Date(second.getFullYear(), second.getMonth(), second.getDate(), 23, 59, 59, 999);
      const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000));
      if (diffDays <= 2) granularity = "hour";
      else if (diffDays <= 95) granularity = "day";
      else granularity = "month";
      rangeLabel = `${first.toLocaleDateString("en-US", { month: "short", day: "2-digit" })} - ${second.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}`;
    }
  }

  const durationMs = Math.max(1, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs + 1);

  return { start, end, prevStart, prevEnd, granularity, rangeLabel };
}

export function getBucketKey(date: Date, granularity: Granularity): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  if (granularity === "hour") {
    const h = String(date.getHours()).padStart(2, "0");
    return `${y}-${m}-${d}T${h}`;
  }
  if (granularity === "month") {
    return `${y}-${m}`;
  }
  return `${y}-${m}-${d}`;
}

export function calcDeltaPct(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}
