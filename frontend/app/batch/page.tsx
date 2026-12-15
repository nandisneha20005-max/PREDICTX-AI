"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Play,
  Square,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/states";
import { api } from "@/lib/api";
import {
  MAX_BATCH_ROWS,
  parseBatchCsv,
  SAMPLE_BATCH_CSV,
  type ParsedBatchRow,
} from "@/lib/csv";
import { formatProbability, getRiskCategory } from "@/lib/format";
import type { PredictionResponse } from "@/lib/types";

interface BatchResultRow {
  rowNumber: number;
  air_temperature_k: number;
  process_temperature_k: number;
  rotational_speed_rpm: number;
  torque_nm: number;
  tool_wear_min: number;
  product_type: string;
  prediction: PredictionResponse | null;
  error: string | null;
}

export default function BatchPredictionPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  const [fileName, setFileName] = useState<string | null>(null);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [parsedRows, setParsedRows] = useState<ParsedBatchRow[]>([]);

  const [processing, setProcessing] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);
  const [results, setResults] = useState<BatchResultRow[]>([]);

  const validRows = parsedRows.filter((r) => r.payload !== null);
  const invalidRows = parsedRows.filter((r) => r.error !== null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setResults([]);
    setProcessedCount(0);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const parsed = parseBatchCsv(text);
      setHeaderError(parsed.headerError);
      setTruncated(parsed.truncated);
      setParsedRows(parsed.rows);
    };
    reader.readAsText(file);
  }

  function downloadTemplate() {
    const blob = new Blob([SAMPLE_BATCH_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "predictx-batch-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function runBatch() {
    if (validRows.length === 0) return;
    cancelRef.current = false;
    setProcessing(true);
    setResults([]);
    setProcessedCount(0);

    const collected: BatchResultRow[] = [];
    for (let i = 0; i < validRows.length; i += 1) {
      if (cancelRef.current) break;
      const row = validRows[i];
      if (!row.payload) continue;

      try {
        const prediction = await api.predictions.predict(row.payload);
        collected.push({
          rowNumber: row.rowNumber,
          ...row.payload,
          prediction,
          error: null,
        });
      } catch (err) {
        collected.push({
          rowNumber: row.rowNumber,
          ...row.payload,
          prediction: null,
          error: err instanceof Error ? err.message : "Prediction failed",
        });
      }

      setProcessedCount(i + 1);
      setResults([...collected]);
    }

    setProcessing(false);
  }

  function exportResultsCsv() {
    if (results.length === 0) return;
    const header = [
      "row_number",
      "air_temperature_k",
      "process_temperature_k",
      "rotational_speed_rpm",
      "torque_nm",
      "tool_wear_min",
      "product_type",
      "failure_probability",
      "predicted_failure",
      "classification_threshold",
      "model_name",
      "error",
    ].join(",");

    const lines = results.map((r) =>
      [
        r.rowNumber,
        r.air_temperature_k,
        r.process_temperature_k,
        r.rotational_speed_rpm,
        r.torque_nm,
        r.tool_wear_min,
        r.product_type,
        r.prediction ? r.prediction.failure_probability.toFixed(6) : "",
        r.prediction ? r.prediction.predicted_failure : "",
        r.prediction ? r.prediction.classification_threshold : "",
        r.prediction ? r.prediction.model_name : "",
        r.error ? `"${r.error.replace(/"/g, '""')}"` : "",
      ].join(","),
    );

    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "predictx-batch-results.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const previewColumns: Column<ParsedBatchRow>[] = [
    {
      key: "row",
      header: "Row",
      render: (r) => <span className="font-mono text-xs">#{r.rowNumber}</span>,
    },
    {
      key: "air",
      header: "Air (K)",
      render: (r) => (
        <span className="font-mono text-xs">
          {r.payload ? r.payload.air_temperature_k : "—"}
        </span>
      ),
    },
    {
      key: "process",
      header: "Process (K)",
      render: (r) => (
        <span className="font-mono text-xs">
          {r.payload ? r.payload.process_temperature_k : "—"}
        </span>
      ),
    },
    {
      key: "speed",
      header: "Speed (rpm)",
      render: (r) => (
        <span className="font-mono text-xs">
          {r.payload ? r.payload.rotational_speed_rpm : "—"}
        </span>
      ),
    },
    {
      key: "torque",
      header: "Torque (Nm)",
      render: (r) => (
        <span className="font-mono text-xs">
          {r.payload ? r.payload.torque_nm : "—"}
        </span>
      ),
    },
    {
      key: "wear",
      header: "Wear (min)",
      render: (r) => (
        <span className="font-mono text-xs">
          {r.payload ? r.payload.tool_wear_min : "—"}
        </span>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (r) => (
        <span className="font-mono text-xs">
          {r.payload ? r.payload.product_type : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Validation",
      render: (r) =>
        r.error ? (
          <Badge variant="danger">{r.error}</Badge>
        ) : (
          <Badge variant="success">Valid</Badge>
        ),
    },
  ];

  const resultColumns: Column<BatchResultRow>[] = [
    {
      key: "row",
      header: "Row",
      render: (r) => <span className="font-mono text-xs">#{r.rowNumber}</span>,
    },
    {
      key: "type",
      header: "Type",
      render: (r) => <Badge variant="neutral">Type {r.product_type}</Badge>,
    },
    {
      key: "sensors",
      header: "Sensors",
      render: (r) => (
        <span className="font-mono text-xs text-slate-300">
          {r.air_temperature_k}K / {r.process_temperature_k}K · {r.rotational_speed_rpm}rpm · {r.torque_nm}Nm · {r.tool_wear_min}m
        </span>
      ),
    },
    {
      key: "prob",
      header: "Probability",
      render: (r) =>
        r.prediction ? (
          <span className="font-mono text-xs font-semibold text-slate-100">
            {formatProbability(r.prediction.failure_probability)}
          </span>
        ) : (
          <span className="text-xs text-rose-300">—</span>
        ),
    },
    {
      key: "outcome",
      header: "Outcome",
      render: (r) => {
        if (r.error || !r.prediction) {
          return <Badge variant="danger">{r.error ?? "Error"}</Badge>;
        }
        const risk = getRiskCategory(
          r.prediction.failure_probability,
          r.prediction.classification_threshold,
        );
        return (
          <Badge
            variant={
              r.prediction.predicted_failure
                ? "danger"
                : risk === "elevated"
                  ? "warning"
                  : "success"
            }
          >
            {r.prediction.predicted_failure ? "Failure Risk" : "Normal"}
          </Badge>
        );
      },
    },
  ];

  const failureCount = results.filter((r) => r.prediction?.predicted_failure).length;
  const normalCount = results.filter(
    (r) => r.prediction && !r.prediction.predicted_failure,
  ).length;
  const errorCount = results.filter((r) => r.error !== null).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batch Prediction"
        description={`Upload a CSV file (up to ${MAX_BATCH_ROWS} rows) to validate and score sequentially via POST /api/predictions/predict.`}
        badge="Client Sequential"
        badgeVariant="info"
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={downloadTemplate}
            icon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Sample CSV
          </Button>
        }
      />

      {/* Upload card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Upload Sensor CSV</CardTitle>
            <CardDescription>
              Accepts API column names (air_temperature_k, ...) or AI4I 2020 headers (Air temperature [K], ...).
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={processing}
              onClick={() => fileInputRef.current?.click()}
              icon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {fileName ? "Replace CSV" : "Select CSV File"}
            </Button>
            {validRows.length > 0 && !processing && (
              <Button
                size="sm"
                onClick={() => void runBatch()}
                icon={<Play className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Score {validRows.length} Valid Rows
              </Button>
            )}
            {processing && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  cancelRef.current = true;
                }}
                icon={<Square className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Stop ({processedCount}/{validRows.length})
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {headerError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{headerError}</span>
            </div>
          )}

          {truncated && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                File exceeded {MAX_BATCH_ROWS} rows; truncated to the first{" "}
                {MAX_BATCH_ROWS} data rows for safe sequential scoring.
              </span>
            </div>
          )}

          {parsedRows.length === 0 ? (
            <EmptyState
              title="No CSV Loaded"
              description="Select a CSV file or download the sample template to preview and score sensor batches."
              icon={<FileSpreadsheet className="h-5 w-5" aria-hidden="true" />}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="neutral">File: {fileName}</Badge>
                <Badge variant="success">{validRows.length} Valid</Badge>
                {invalidRows.length > 0 && (
                  <Badge variant="danger">{invalidRows.length} Invalid</Badge>
                )}
              </div>
              {processing && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Scoring rows sequentially...</span>
                    <span className="font-mono">
                      {processedCount} / {validRows.length}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-200"
                      style={{
                        width: `${Math.round((processedCount / validRows.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
              <DataTable
                columns={previewColumns}
                data={parsedRows}
                rowKey={(r) => r.rowNumber}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Batch Scoring Results</CardTitle>
              <CardDescription>
                {results.length} scored · {failureCount} failure risk · {normalCount} normal · {errorCount} API errors
              </CardDescription>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={exportResultsCsv}
              icon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Export Results CSV
            </Button>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={resultColumns}
              data={results}
              rowKey={(r) => r.rowNumber}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
