// Shared raw-file parser for CSV + XLSX imports.
// Returns { headers, rows } as untransformed string maps so the mapping UI
// can let the user remap columns before validation runs.

import Papa from "papaparse";
import * as XLSX from "xlsx";

export interface RawParseResult {
  headers: string[];
  rows: Record<string, string>[];
}

export async function parseRawFile(file: File): Promise<RawParseResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
      defval: "",
      raw: false,
    });
    const headers = json.length > 0 ? Object.keys(json[0]).map((h) => h.trim()) : [];
    const rows = json.map((r) => {
      const out: Record<string, string> = {};
      Object.entries(r).forEach(([k, v]) => {
        out[k.trim()] = v == null ? "" : String(v).trim();
      });
      return out;
    });
    return { headers, rows };
  }
  // default: CSV
  return new Promise<RawParseResult>((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (res) => {
        const data = (res.data || []).map((r) => {
          const out: Record<string, string> = {};
          Object.entries(r).forEach(([k, v]) => {
            out[k] = v == null ? "" : String(v).trim();
          });
          return out;
        });
        const headers = data.length > 0 ? Object.keys(data[0]) : (res.meta?.fields || []);
        resolve({ headers, rows: data });
      },
      error: (e) => reject(e),
    });
  });
}

// Apply user's column mapping: { csvHeader: canonicalField | "__ignore__" }
// Returns rows keyed by canonical field names so existing validators work unchanged.
export function applyMapping(
  rows: Record<string, string>[],
  mapping: Record<string, string>
): Record<string, string>[] {
  return rows.map((r) => {
    const out: Record<string, string> = {};
    Object.entries(mapping).forEach(([csvHeader, target]) => {
      if (!target || target === "__ignore__") return;
      // Last write wins if user maps two columns to the same target
      out[target] = r[csvHeader] ?? "";
    });
    return out;
  });
}

// Build initial auto-mapping: csvHeader -> canonical (or "__ignore__")
// using exact match + alias dictionary (case/underscore/space insensitive).
export function autoMap(
  csvHeaders: string[],
  canonicalFields: string[],
  aliases: Record<string, string> = {}
): Record<string, string> {
  const norm = (s: string) =>
    s.toLowerCase().replace(/[\s_\-]+/g, "").replace(/[^a-z0-9]/g, "");

  const canonByNorm = new Map<string, string>();
  canonicalFields.forEach((c) => canonByNorm.set(norm(c), c));

  const aliasByNorm = new Map<string, string>();
  Object.entries(aliases).forEach(([alias, target]) => {
    aliasByNorm.set(norm(alias), target);
  });

  const result: Record<string, string> = {};
  csvHeaders.forEach((h) => {
    const n = norm(h);
    if (canonByNorm.has(n)) {
      result[h] = canonByNorm.get(n)!;
    } else if (aliasByNorm.has(n)) {
      result[h] = aliasByNorm.get(n)!;
    } else {
      result[h] = "__ignore__";
    }
  });
  return result;
}
