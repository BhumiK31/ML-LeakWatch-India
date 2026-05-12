import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RiskBadge } from "@/components/district/RiskBadge";
import { IndiaMapClient } from "@/components/map/IndiaMapClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const s = await api.scheme(slug);
    return { title: s.name, description: s.description ?? undefined };
  } catch {
    return { title: slug };
  }
}

async function Body({ slug }: { slug: string }) {
  let scheme;
  try {
    scheme = await api.scheme(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  let scores = { items: [] as Awaited<ReturnType<typeof api.scores>>["items"] };
  try {
    scores = await api.scores({ scheme: scheme.slug, limit: 1500 });
  } catch {}
  const flagged = scores.items.filter((s) => s.band === "High" || s.band === "Critical");
  const worst = [...scores.items].sort((a, b) => b.risk_score - a.risk_score).slice(0, 10);
  const avgRisk = scores.items.length
    ? scores.items.reduce((a, s) => a + s.risk_score, 0) / scores.items.length
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{scheme.name}</h1>
        {scheme.description && (
          <p className="text-sm text-muted-foreground mt-1 max-w-3xl">{scheme.description}</p>
        )}
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <StatCard label="Districts scored" value={new Set(scores.items.map((i) => i.district_id)).size.toLocaleString("en-IN")} />
        <StatCard label="Flagged High/Critical" value={flagged.length.toLocaleString("en-IN")} />
        <StatCard label="Avg risk score" value={`${avgRisk.toFixed(0)}/100`} />
      </div>

      <IndiaMapClient scores={scores.items} height="460px" />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Worst offenders</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y">
            {worst.map((s) => (
              <li key={`${s.district_id}-${s.year}`} className="flex items-center justify-between p-3">
                <Link href={`/district/${s.district_id}`} className="hover:underline">
                  <span className="font-medium">{s.district}</span>
                  <span className="text-muted-foreground"> · {s.state}</span>
                </Link>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums">{s.risk_score.toFixed(1)}</span>
                  <RiskBadge band={s.band} />
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}

export default async function SchemePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <div className="container mx-auto px-4 py-8">
      <Suspense fallback={<Skeleton className="w-full h-96" />}>
        <Body slug={slug} />
      </Suspense>
    </div>
  );
}
