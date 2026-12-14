import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalView } from "@/components/PortalView";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Client portal" };
export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "CLIENT") redirect("/projects");
  return <PortalView name={user.name} />;
}
