import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FounderDashboard } from "@/components/FounderDashboard";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "My Dashboard" };

export default async function FounderPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");
  return <FounderDashboard />;
}
