import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadsView } from "@/components/LeadsView";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <LeadsView />
    </Suspense>
  );
}
