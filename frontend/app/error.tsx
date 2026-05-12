"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container mx-auto px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground mt-2">
        The backend may be unreachable. Try again in a moment.
      </p>
      <Button onClick={reset} className="mt-6">Retry</Button>
    </div>
  );
}
