import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="lw-fade-in">
      <section
        className="lw-wrap"
        style={{ paddingTop: 80, paddingBottom: 56 }}
      >
        <Skeleton className="h-3 w-48" />
        <Skeleton className="mt-6 h-12 w-80" />
        <Skeleton className="mt-5 h-5 w-full max-w-xl" />
      </section>
      <section className="lw-wrap" style={{ paddingBottom: 96 }}>
        <div
          className="grid"
          style={{ gridTemplateColumns: "260px 1fr", gap: 56 }}
        >
          <aside className="space-y-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </aside>
          <div
            className="grid"
            style={{ gridTemplateColumns: "1fr 360px", gap: 32 }}
          >
            <Skeleton className="w-full" style={{ height: 720 }} />
            <Skeleton className="w-full" style={{ height: 720 }} />
          </div>
        </div>
      </section>
    </div>
  );
}
