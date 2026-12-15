import type { PredictionRequest, ProductType } from "./types";

export const MAX_BATCH_ROWS = 100;

export interface ParsedBatchRow {
  rowNumber: number;
  raw: Record<string, string>;
  payload: PredictionRequest | null;
  error: string | null;
}

const HEADER_ALIASES: Record<string, keyof PredictionRequest> = {
  air_temperature_k: "air_temperature_k",
  "air temperature [k]": "air_temperature_k",
  process_temperature_k: "process_temperature_k",
  "process temperature [k]": "process_temperature_k",
  rotational_speed_rpm: "rotational_speed_rpm",
  "rotational speed [rpm]": "rotational_speed_rpm",
  torque_nm: "torque_nm",
  "torque [nm]": "torque_nm",
  tool_wear_min: "tool_wear_min",
  "tool wear [min]": "tool_wear_min",
  product_type: "product_type",
  type: "product_type",
};

const REQUIRED_FIELDS: Array<keyof PredictionRequest> = [
  "air_temperature_k",
  "process_temperature_k",
  "rotational_speed_rpm",
  "torque_nm",
  "tool_wear_min",
  "product_type",
];

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseBatchCsv(text: string): {
  rows: ParsedBatchRow[];
  truncated: boolean;
  headerError: string | null;
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      rows: [],
      truncated: false,
      headerError: "CSV must include a header row and at least one data row.",
    };
  }

  const rawHeaders = splitCsvLine(lines[0]);
  const mappedHeaders = rawHeaders.map(
    (h) => HEADER_ALIASES[h.trim().toLowerCase()] ?? null,
  );

  const missing = REQUIRED_FIELDS.filter((f) => !mappedHeaders.includes(f));
  if (missing.length > 0) {
    return {
      rows: [],
      truncated: false,
      headerError: `Missing required columns: ${missing.join(", ")}`,
    };
  }

  const dataLines = lines.slice(1);
  const truncated = dataLines.length > MAX_BATCH_ROWS;
  const boundedLines = dataLines.slice(0, MAX_BATCH_ROWS);

  const rows: ParsedBatchRow[] = boundedLines.map((line, index) => {
    const rowNumber = index + 2;
    const cells = splitCsvLine(line);
    const raw: Record<string, string> = {};
    const mapped: Partial<Record<keyof PredictionRequest, string>> = {};

    rawHeaders.forEach((h, i) => {
      const val = cells[i] ?? "";
      raw[h] = val;
      const key = mappedHeaders[i];
      if (key) {
        mapped[key] = val;
      }
    });

    const air = Number(mapped.air_temperature_k);
    const process = Number(mapped.process_temperature_k);
    const speed = Number(mapped.rotational_speed_rpm);
    const torque = Number(mapped.torque_nm);
    const wear = Number(mapped.tool_wear_min);
    const pType = (mapped.product_type ?? "").trim().toUpperCase();

    const errors: string[] = [];
    if (!Number.isFinite(air) || air <= 0) errors.push("air_temperature_k must be > 0");
    if (!Number.isFinite(process) || process <= 0) errors.push("process_temperature_k must be > 0");
    if (!Number.isFinite(speed) || speed < 0) errors.push("rotational_speed_rpm must be >= 0");
    if (!Number.isFinite(torque) || torque < 0) errors.push("torque_nm must be >= 0");
    if (!Number.isFinite(wear) || wear < 0) errors.push("tool_wear_min must be >= 0");
    if (pType !== "L" && pType !== "M" && pType !== "H") {
      errors.push("product_type must be L, M, or H");
    }

    if (errors.length > 0) {
      return {
        rowNumber,
        raw,
        payload: null,
        error: errors.join("; "),
      };
    }

    return {
      rowNumber,
      raw,
      payload: {
        air_temperature_k: air,
        process_temperature_k: process,
        rotational_speed_rpm: speed,
        torque_nm: torque,
        tool_wear_min: wear,
        product_type: pType as ProductType,
      },
      error: null,
    };
  });

  return { rows, truncated, headerError: null };
}

export const SAMPLE_BATCH_CSV = [
  "air_temperature_k,process_temperature_k,rotational_speed_rpm,torque_nm,tool_wear_min,product_type",
  "298.1,308.6,1551,42.8,0,M",
  "303.5,312.0,1250,72.5,230,L",
  "299.2,309.4,1480,45.1,85,H",
].join("\n");
