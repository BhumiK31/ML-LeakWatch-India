import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Developer portal · LeakWatch" };

export default function DevelopersPage() {
  return (
    <div className="container mx-auto px-4 py-10 space-y-8 max-w-3xl">
      <header>
        <h1 className="text-3xl font-bold">LeakWatch Public API</h1>
        <p className="text-muted-foreground mt-2">
          Read-only programmatic access to scored districts, leaderboards, and
          time series.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quick start</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <pre className="bg-muted/40 rounded-md p-3 overflow-x-auto text-xs">
            {`curl https://api.leakwatch.app/api/scores?scheme=MGNREGA&min_risk=70`}
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Endpoints</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ul className="space-y-2">
            <li>
              <code className="bg-muted/40 px-1.5 py-0.5 rounded">GET /api/scores</code>
              <div className="text-muted-foreground text-xs">
                Filter by scheme, year, state, min_risk; up to 1,000 rows.
              </div>
            </li>
            <li>
              <code className="bg-muted/40 px-1.5 py-0.5 rounded">GET /api/districts</code>
              <div className="text-muted-foreground text-xs">
                District listing with the latest score per district.
              </div>
            </li>
            <li>
              <code className="bg-muted/40 px-1.5 py-0.5 rounded">
                GET /api/timeseries/&#123;district_id&#125;
              </code>
              <div className="text-muted-foreground text-xs">
                Year-by-year funds, households worked, and risk score.
              </div>
            </li>
          </ul>
          <Button asChild variant="outline" size="sm">
            <a href="/openapi.json" target="_blank" rel="noreferrer">
              OpenAPI JSON
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Terms</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Attribution required (&ldquo;Source: LeakWatch&rdquo; with link).</p>
          <p>
            No redistribution of personally-identifying data. Aggregate
            district-level statistics are fine.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
