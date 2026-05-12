"use client";

import * as React from "react";
import { UploadCloud, CheckCircle2, AlertCircle } from "lucide-react";
import Papa from "papaparse";
import { api, ApiError, API_BASE } from "@/lib/api";
import type { ScoreCsvResult } from "@/lib/api-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Preview = { columns: string[]; rows: Record<string, string>[] };

export function UploadForm() {
  const [file, setFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [status, setStatus] = React.useState<"idle" | "parsing" | "uploading" | "done" | "error">("idle");
  const [result, setResult] = React.useState<ScoreCsvResult | null>(null);
  const [errMsg, setErrMsg] = React.useState<string | null>(null);
  const [dragOver, setDragOver] = React.useState(false);

  const onFile = (f: File) => {
    setFile(f);
    setResult(null);
    setErrMsg(null);
    setStatus("parsing");
    Papa.parse<Record<string, string>>(f, {
      header: true,
      skipEmptyLines: true,
      preview: 5,
      complete: (res) => {
        setPreview({
          columns: res.meta.fields ?? [],
          rows: res.data,
        });
        setStatus("idle");
      },
      error: () => {
        setErrMsg("Could not parse CSV");
        setStatus("error");
      },
    });
  };

  const submit = async () => {
    if (!file) return;
    setStatus("uploading");
    setErrMsg(null);
    try {
      const res = await api.uploadCsv(file);
      setResult(res);
      setStatus("done");
    } catch (e) {
      setErrMsg(
        e instanceof ApiError
          ? `Upload failed: ${e.status}`
          : "Upload failed — is the backend running?"
      );
      setStatus("error");
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) onFile(f);
        }}
        className={`rounded-lg border-2 border-dashed p-10 text-center transition-colors ${
          dragOver ? "border-primary bg-accent/40" : "border-muted-foreground/30"
        }`}
      >
        <UploadCloud className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
        <p className="mt-3 text-sm">
          Drop a CSV here or{" "}
          <label className="underline cursor-pointer">
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFile(f);
              }}
            />
            click to browse
          </label>
        </p>
        {file && <p className="mt-2 text-xs text-muted-foreground">{file.name} · {(file.size / 1024).toFixed(1)} KB</p>}
      </div>

      {preview && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/50">
                <tr>
                  {preview.columns.map((c) => (
                    <th key={c} className="text-left p-2 font-medium">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r, i) => (
                  <tr key={i} className="border-t">
                    {preview.columns.map((c) => (
                      <td key={c} className="p-2 truncate max-w-[12ch]">{r[c]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-3">
        <Button onClick={submit} disabled={!file || status === "uploading" || status === "parsing"}>
          {status === "uploading" ? "Scoring…" : "Score CSV"}
        </Button>
        {status === "uploading" && (
          <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
            <div className="h-full w-1/3 animate-pulse bg-primary" />
          </div>
        )}
      </div>

      {errMsg && (
        <div className="flex items-center gap-2 rounded border border-destructive/60 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          {errMsg}
        </div>
      )}

      {result && (
        <Card>
          <CardContent className="pt-6 space-y-3">
            <div className="flex items-center gap-2 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">Scored {result.rows_scored} rows (dataset #{result.dataset_id})</span>
            </div>
            <Button asChild variant="outline">
              <a
                href={
                  result.download_url.startsWith("http")
                    ? result.download_url
                    : `${API_BASE}${result.download_url}`
                }
                target="_blank"
                rel="noreferrer"
              >
                Download scored CSV
              </a>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
