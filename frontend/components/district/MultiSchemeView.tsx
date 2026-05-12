import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { MultiSchemeOut } from "@/lib/api-types";
import { formatFundsLakh } from "@/lib/utils";

async function load(districtId: number): Promise<MultiSchemeOut | null> {
  try {
    return await api.multiScheme(districtId);
  } catch {
    return null;
  }
}

export async function MultiSchemeView({ districtId }: { districtId: number }) {
  const data = await load(districtId);
  if (!data || data.series.length < 2) {
    return (
      <div className="text-sm text-muted-foreground p-4">
        Multi-scheme view requires data across at least two schemes for this district.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">
            Combined risk (avg latest)
          </div>
          <div className="text-2xl font-semibold">
            {data.combined_risk?.toFixed(0) ?? "—"}/100
          </div>
        </div>
        <div className="text-xs text-muted-foreground">
          Across {data.series.length} active schemes
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {data.series.map((s) => {
          const latest = [...s.points]
            .reverse()
            .find((p) => p.risk_score !== null || p.funds !== null);
          return (
            <Card key={s.scheme}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{s.scheme}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-1">
                {latest ? (
                  <>
                    <div>
                      Latest year: <span className="font-medium">{latest.year}</span>
                    </div>
                    <div>
                      Funds: <span className="font-medium">{formatFundsLakh(latest.funds)}</span>
                    </div>
                    <div>
                      Risk:{" "}
                      <span className="font-medium">
                        {latest.risk_score !== null ? latest.risk_score.toFixed(0) : "—"}
                      </span>{" "}
                      <span className="text-muted-foreground">{latest.band ?? ""}</span>
                    </div>
                  </>
                ) : (
                  <span className="text-muted-foreground">No data</span>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
