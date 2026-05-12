import { AlertTriangle, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ShapFactor } from "@/lib/api-types";

export function ReasonCard({
  reason,
  factors,
  band,
}: {
  reason: string | null;
  factors?: ShapFactor[];
  band?: string | null;
}) {
  const severe = band === "High" || band === "Critical";
  const hasFactors = !!factors && factors.length > 0;
  const fallback =
    band === "Low"
      ? "This district is not flagged — its risk score is below the Moderate threshold, so no leakage narrative is generated."
      : hasFactors
        ? "No narrative was generated, but the top contributing factors are shown below."
        : "No explanation is available for this district yet.";
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 space-y-0">
        {severe ? (
          <AlertTriangle className="h-5 w-5 text-red-500" aria-hidden />
        ) : (
          <Info className="h-5 w-5 text-muted-foreground" aria-hidden />
        )}
        <CardTitle className="text-base">Why this score</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed">{reason || fallback}</p>
        {factors && factors.length > 0 && (
          <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
            {factors.slice(0, 5).map((f) => (
              <li key={f.feature} className="flex justify-between">
                <span>{f.feature}</span>
                <span className={f.contribution >= 0 ? "text-red-500" : "text-green-600"}>
                  {f.contribution >= 0 ? "+" : ""}
                  {f.contribution.toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
