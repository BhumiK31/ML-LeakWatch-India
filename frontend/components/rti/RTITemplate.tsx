"use client";

import * as React from "react";
import { Copy, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { API_BASE, api } from "@/lib/api";
import type { RTILetter } from "@/lib/api-types";

export function RTITemplate({
  districtId,
  scheme = "MGNREGA",
}: {
  districtId: number;
  scheme?: string;
}) {
  const [name, setName] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [letter, setLetter] = React.useState<RTILetter | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) setLoading(true);
      try {
        const l = await api.rti(districtId, {
          scheme,
          name: name || undefined,
          address: address || undefined,
        });
        if (!cancelled) setLetter(l);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [districtId, scheme, name, address]);

  const pdfUrl = (() => {
    const u = new URL(`${API_BASE}/api/rti/${districtId}/pdf`);
    u.searchParams.set("scheme", scheme);
    if (name) u.searchParams.set("name", name);
    if (address) u.searchParams.set("address", address);
    return u.toString();
  })();

  const copyText = () => {
    if (!letter || typeof navigator === "undefined") return;
    navigator.clipboard.writeText(letter.body).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-6">
      <Card>
        <CardContent className="space-y-4 p-4">
          <div>
            <Label htmlFor="rti-name">Your name</Label>
            <Input
              id="rti-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Anjali Sharma"
            />
          </div>
          <div>
            <Label htmlFor="rti-address">Your address</Label>
            <textarea
              id="rti-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, city, PIN"
              className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          {letter?.authority && (
            <div className="text-xs text-muted-foreground">
              <div className="font-semibold text-foreground">Target authority</div>
              <div>{letter.authority.designation}</div>
              <div className="mt-1 whitespace-pre-line">{letter.authority.address}</div>
              {letter.authority.email && (
                <div className="mt-1">{letter.authority.email}</div>
              )}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Button asChild disabled={!letter}>
              <a href={pdfUrl} target="_blank" rel="noreferrer">
                <Download className="h-4 w-4" />
                Download PDF
              </a>
            </Button>
            <Button variant="outline" onClick={copyText} disabled={!letter}>
              <Copy className="h-4 w-4" />
              {copied ? "Copied" : "Copy text"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Generating…
            </div>
          ) : (
            <pre className="whitespace-pre-wrap font-serif text-sm leading-relaxed p-6">
              {letter?.body ?? "No letter available."}
            </pre>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
