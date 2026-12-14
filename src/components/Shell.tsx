"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext } from "react";
import { api } from "@/lib/client-api";

export type PublicUser = { id: string; name: string; email: string; role: "ADMIN" | "MEMBER" };

const UserContext = createContext<PublicUser | null>(null);

export function useCurrentUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("Missing user");
  return user;
}

const links = [
  { href: "/", label: "Home" },
  { href: "/leads", label: "Leads" },
  { href: "/attendance", label: "Attendance" },
  { href: "/team", label: "Team", admin: true },
];

export function Shell({ user, children }: { user: PublicUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const items = links.filter((link) => !link.admin || user.role === "ADMIN");

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <UserContext.Provider value={user}>
      <div className="min-h-dvh">
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col bg-sidebar text-[#e7e1d6] md:flex">
          <div className="px-6 pb-2 pt-7">
            <div className="font-display text-[1.7rem] leading-none tracking-tight text-[#f6f1e7]">Client Desk</div>
            <p className="mt-2 text-xs leading-5 text-[#aeb8b2]">H. M. Adil Hussain · Lahore</p>
          </div>
          <nav className="mt-6 flex flex-1 flex-col gap-1 px-3">
            {items.map((link) => {
              const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-xl px-3 py-2.5 text-sm font-medium ${active ? "bg-white/10 text-white" : "text-[#c9d2cd] hover:bg-white/5"}`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-white/10 px-4 py-4">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-[#aeb8b2]">{user.role === "ADMIN" ? "Admin" : "Member"} · {user.email}</p>
            <button type="button" onClick={logout} className="mt-3 text-xs font-medium text-[#d5e8df] hover:text-white">
              Sign out
            </button>
          </div>
        </aside>

        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur md:hidden">
          <div>
            <div className="font-display text-xl leading-none">Client Desk</div>
            <p className="text-[11px] text-mute">{user.name}</p>
          </div>
          <button type="button" onClick={logout} className="text-sm font-medium text-pine">
            Sign out
          </button>
        </div>

        <main className="min-w-0 px-4 pb-28 pt-5 md:pl-[272px] md:pr-8 md:pb-12 md:pt-8">{children}</main>

        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur md:hidden">
          <div className={`grid pb-[env(safe-area-inset-bottom)] ${items.length >= 4 ? "grid-cols-4" : items.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {items.map((link) => {
              const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link key={link.href} href={link.href} className={`px-1 py-3 text-center font-medium ${items.length >= 4 ? "text-xs" : "text-sm"} ${active ? "text-pine" : "text-mute"}`}>
                  {link.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </UserContext.Provider>
  );
}
