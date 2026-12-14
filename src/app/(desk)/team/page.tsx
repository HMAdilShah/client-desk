import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TeamView } from "@/components/TeamView";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");
  return <TeamView />;
}
