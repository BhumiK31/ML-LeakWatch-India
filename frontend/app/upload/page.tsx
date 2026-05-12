import type { Metadata } from "next";
import { UploadForm } from "./UploadForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Upload" };

const COLUMNS = [
  "district",
  "state",
  "year",
  "scheme",
  "funds_allocated",
  "funds_spent",
  "households_worked",
  "persondays_generated",
  "aadhaar_linked_pct",
];

export default function UploadPage() {
  return (
    <div className="container mx-auto px-4 py-8 grid lg:grid-cols-[1fr_320px] gap-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Score your own data</h1>
          <p className="text-sm text-muted-foreground">
            Drop a CSV with one row per district-year to get risk scores back.
          </p>
        </div>
        <UploadForm />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Expected columns</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="text-xs font-mono space-y-1">
            {COLUMNS.map((c) => (
              <li key={c} className="text-muted-foreground">{c}</li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            Missing columns are imputed where possible. Unknown columns are ignored.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
