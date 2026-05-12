import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

async function loadSnapshot(slug: string) {
  try {
    return await api.snapshot(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    return null;
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const snap = await loadSnapshot(id);
  if (!snap) return { title: "Snapshot · LeakWatch" };
  return {
    title: `${snap.title} · LeakWatch`,
    description: snap.title,
    openGraph: {
      title: snap.title,
      description: `LeakWatch risk snapshot for FY ${snap.year ?? "—"}.`,
      images: [`/share/${snap.slug}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      title: snap.title,
      images: [`/share/${snap.slug}/opengraph-image`],
    },
  };
}

export default async function SharePage({ params }: Params) {
  const { id } = await params;
  const snap = await loadSnapshot(id);
  if (!snap) notFound();
  redirect(
    `/district/${snap.district_id}${snap.year ? `?year=${snap.year}` : ""}`
  );
}
