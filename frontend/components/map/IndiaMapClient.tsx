"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

export const IndiaMapClient = dynamic(
  () => import("./IndiaMap").then((m) => m.IndiaMap),
  {
    ssr: false,
    loading: () => <Skeleton className="w-full" style={{ height: 560 }} />,
  }
);
