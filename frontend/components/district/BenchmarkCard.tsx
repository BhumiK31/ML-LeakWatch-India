import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { Benchmark } from "@/lib/api-types";

async function load(districtId: number): Promise<Benchmark[]> {
  try {
    return await api.benchmarks(districtId);
  } catch {
    return [];
  }
}

export async function BenchmarkCard({ districtId }: { districtId: number }) {
  const rows = await load(districtId);
  if (rows.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Benchmarks &amp; percentiles</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map((b, i) => (
          <div key={i} className="text-sm">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              {b.label}
            </div>
            <div className="mt-1">{b.statement}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
