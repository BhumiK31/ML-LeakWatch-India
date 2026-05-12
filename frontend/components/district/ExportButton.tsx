"use client";

import * as React from "react";
import { Download, Share2, Link2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { API_BASE, api } from "@/lib/api";

export function ExportButton({ districtId, districtName }: { districtId: number; districtName: string }) {
  const pdfUrl = `${API_BASE}/api/export/district/${districtId}/pdf`;
  const csvUrl = `${API_BASE}/api/export/district/${districtId}/csv`;
  const [shareUrl, setShareUrl] = React.useState<string | null>(null);

  const copy = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(window.location.href).catch(() => {});
  };

  const makeShortLink = async () => {
    if (typeof window === "undefined") return;
    try {
      const snap = await api.createSnapshot(districtId);
      const url = `${window.location.origin}/share/${snap.slug}`;
      setShareUrl(url);
      navigator.clipboard.writeText(url).catch(() => {});
    } catch {
      // fall back to current URL
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
  };

  const share = (platform: "twitter" | "whatsapp") => {
    if (typeof window === "undefined") return;
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`LeakWatch: ${districtName} risk report`);
    const target =
      platform === "twitter"
        ? `https://twitter.com/intent/tweet?url=${url}&text=${text}`
        : `https://wa.me/?text=${text}%20${url}`;
    window.open(target, "_blank", "noopener,noreferrer");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="h-4 w-4" />
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem asChild>
          <a href={pdfUrl} target="_blank" rel="noreferrer">
            <FileText className="h-4 w-4 mr-2" />
            Download PDF
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={csvUrl} target="_blank" rel="noreferrer">
            <Download className="h-4 w-4 mr-2" />
            Download CSV
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={copy}>
          <Link2 className="h-4 w-4 mr-2" />
          Copy link
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={makeShortLink}>
          <Share2 className="h-4 w-4 mr-2" />
          {shareUrl ? "Short link copied" : "Create share link"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => share("twitter")}>
          <Share2 className="h-4 w-4 mr-2" />
          Share on X
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => share("whatsapp")}>
          <Share2 className="h-4 w-4 mr-2" />
          Share on WhatsApp
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
