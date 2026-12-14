import type { Metadata } from "next";
import { ReportView } from "@/components/ReportView";

export const metadata: Metadata = { title: "Monthly report" };

export default function ReportPage() {
  return <ReportView />;
}
