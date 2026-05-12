"use client";

import * as React from "react";
import { Newspaper, Copy, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { API_BASE, api } from "@/lib/api";
import type { StoryBrief } from "@/lib/api-types";

export function StoryBriefButton({
  districtId,
  scheme = "MGNREGA",
}: {
  districtId: number;
  scheme?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [brief, setBrief] = React.useState<StoryBrief | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [copied, setCopied] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!open || brief) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const b = await api.brief(districtId, { scheme });
        if (!cancelled) setBrief(b);
      } catch {
        if (!cancelled) setBrief(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, brief, districtId, scheme]);

  const pdfUrl = `${API_BASE}/api/brief/${districtId}/pdf?scheme=${scheme}${
    brief?.year ? `&year=${brief.year}` : ""
  }`;

  const copy = (text: string, idx: number) => {
    if (typeof navigator === "undefined") return;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(idx);
      setTimeout(() => setCopied(null), 1500);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="default" size="sm">
          <Newspaper className="h-4 w-4" />
          Story Brief
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Story brief — quote-ready stats</DialogTitle>
          <DialogDescription>
            One-page summary for journalists. Copy any line as a pull quote, or
            download the PDF.
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Building brief…
          </div>
        )}

        {brief && (
          <div className="space-y-4">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Headline
              </div>
              <div className="text-base font-medium mt-1">{brief.headline}</div>
            </div>
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Quote-ready statistics
              </div>
              {brief.quotes.length === 0 && (
                <div className="text-sm text-muted-foreground">
                  Not enough data to generate quotes for this district yet.
                </div>
              )}
              {brief.quotes.map((q, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-sm bg-muted/40 rounded-md p-3"
                >
                  <span className="flex-1">&ldquo;{q}&rdquo;</span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => copy(q, i)}
                    aria-label="Copy quote"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  {copied === i && (
                    <span className="text-xs text-emerald-600 self-center">
                      copied
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button asChild>
            <a href={pdfUrl} target="_blank" rel="noreferrer">
              <Download className="h-4 w-4" />
              Download PDF
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
