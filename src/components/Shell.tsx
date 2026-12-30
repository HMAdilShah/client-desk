"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/client-api";

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER" | "CLIENT";
  duty: "ALL" | "OUTREACH" | "DELIVERY";
};

const UserContext = createContext<PublicUser | null>(null);

export function useCurrentUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("Missing user");
  return user;
}

const links = [
  { href: "/founder", label: "My Dashboard", short: "Mine", admin: true },
  { href: "/", label: "Home", short: "Home" },
  { href: "/leads", label: "Leads", short: "Leads" },
  { href: "/projects", label: "Projects", short: "Work" },
  { href: "/attendance", label: "Attendance", short: "Attend" },
  { href: "/report", label: "Report", short: "Report" },
  { href: "/team", label: "Team", short: "Team", admin: true },
];

export function Shell({ user, children }: { user: PublicUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [navOpen, setNavOpen] = useState(true);
  useEffect(() => {
    const stored = window.localStorage.getItem("desk-nav-open");
    if (stored === "0") setNavOpen(false);
  }, []);
  function toggleNav() {
    setNavOpen((open) => {
      window.localStorage.setItem("desk-nav-open", open ? "0" : "1");
      return !open;
    });
  }
  const allowed = links.filter((link) => {
    if (link.admin && user.role !== "ADMIN") return false;
    if (user.role === "ADMIN") return true;
    if (link.href === "/leads") return user.duty === "OUTREACH";
    if (user.duty === "OUTREACH") return ["/", "/leads", "/projects", "/attendance", "/report"].includes(link.href);
    return ["/", "/projects", "/attendance", "/report"].includes(link.href);
  });
  const items = allowed;
  useEffect(() => {
    const ok = items.some((link) => (link.href === "/" ? pathname === "/" : pathname.startsWith(link.href)));
    if (!ok) router.replace(user.role === "ADMIN" || user.duty === "OUTREACH" ? "/leads" : "/projects");
  }, [pathname, user.duty, user.role, items, router]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <UserContext.Provider value={user}>
      <div className="min-h-dvh">
        <aside className={`fixed inset-y-0 left-0 z-20 hidden flex-col bg-sidebar text-[#e7e1d6] md:flex ${navOpen ? "w-[248px]" : "w-[72px]"}`}>
          <div className={`pb-2 pt-7 ${navOpen ? "px-6" : "px-3"}`}>
            <div className="font-display text-[1.65rem] leading-none tracking-tight text-[#f6f1e7]">{navOpen ? "Zephyr Solutions" : "Z"}</div>
            {navOpen ? <p className="mt-2 text-xs leading-5 text-[#aeb8b2]">CRM · team and clients</p> : null}
            <button type="button" onClick={toggleNav} className="mt-3 text-xs font-medium text-[#d5e8df] hover:text-white">
              {navOpen ? "Minimize menu" : "Menu"}
            </button>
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
                  {navOpen ? link.label : link.short}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-white/10 px-4 py-4">
            {navOpen ? (
              <>
                <p className="truncate text-sm font-medium text-white">{user.name}</p>
                <p className="truncate text-xs text-[#aeb8b2]">{user.role === "ADMIN" ? "Admin" : "Member"} · {user.email}</p>
              </>
            ) : null}
            <button type="button" onClick={logout} className="mt-3 text-xs font-medium text-[#d5e8df] hover:text-white">
              {navOpen ? "Sign out" : "Out"}
            </button>
          </div>
        </aside>

        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur md:hidden">
          <div>
            <div className="font-display text-xl leading-none">Zephyr Solutions</div>
            <p className="text-[11px] text-mute">{user.name}</p>
          </div>
          <button type="button" onClick={logout} className="text-sm font-medium text-pine">
            Sign out
          </button>
        </div>

        <main className={`min-w-0 px-4 pb-32 pt-5 md:pr-6 md:pb-12 md:pt-8 ${navOpen ? "md:pl-[272px]" : "md:pl-[96px]"}`}>{children}</main>

        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur md:hidden">
          <div
            className="grid pb-[env(safe-area-inset-bottom)]"
            style={{ gridTemplateColumns: `repeat(${items.length > 5 ? 4 : items.length}, minmax(0, 1fr))` }}
          >
            {items.map((link) => {
              const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link key={link.href} href={link.href} className={`px-1 py-2.5 text-center text-[11px] font-medium leading-tight ${active ? "text-pine" : "text-mute"}`}>
                  {link.short}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </UserContext.Provider>
  );
}
