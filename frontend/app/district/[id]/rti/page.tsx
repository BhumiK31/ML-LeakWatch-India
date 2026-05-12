import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { RTITemplate } from "@/components/rti/RTITemplate";

export const metadata: Metadata = {
  title: "File an RTI · LeakWatch",
};

export default async function RTIPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let district;
  try {
    district = await api.district(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  if (!district) notFound();

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div>
        <Link
          href={`/district/${id}`}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to {district.name}
        </Link>
        <h1 className="text-3xl font-bold mt-1">
          File an RTI for {district.name}
        </h1>
        <p className="text-muted-foreground">
          Pre-filled letter with the model&apos;s reasoning. Print, sign, and post —
          or email to the listed authority.
        </p>
      </div>
      <RTITemplate districtId={district.id} />
    </div>
  );
}
