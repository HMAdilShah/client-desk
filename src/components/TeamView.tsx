"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import type { PersonJSON } from "@/lib/types";
import { useCurrentUser } from "./Shell";
import { Skeleton } from "./ui";

export function TeamView() {
  const me = useCurrentUser();
  const [people, setPeople] = useState<PersonJSON[] | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "MEMBER" as "MEMBER" | "ADMIN" });
  const [busy, setBusy] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);

  async function load() {
    const data = await api<{ users: PersonJSON[] }>("/api/team");
    setPeople(data.users);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load the team"));
  }, []);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/team", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", email: "", password: "", role: "MEMBER" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add them");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api(`/api/team/${id}`, { method: "DELETE" });
      setPendingRemove(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove them");
    }
  }

  if (!people && !error) return <Skeleton className="h-64" />;

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <section>
        <h1 className="font-display text-4xl tracking-tight">Team</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-mute">
          Add your employee here. They can view and update leads. Only an admin can add or remove people.
        </p>
        <ul className="mt-5 space-y-3">
          {people?.map((person) => (
            <li key={person.id} className="card flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium">{person.name}</p>
                <p className="text-sm text-mute">{person.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-paper px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-mute">
                  {person.role === "ADMIN" ? "Admin" : "Member"}
                </span>
                {person.id !== me.id ? (
                  pendingRemove === person.id ? (
                    <button type="button" className="btn btn-danger px-3 py-1.5 text-xs" onClick={() => remove(person.id)}>
                      Remove
                    </button>
                  ) : (
                    <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => setPendingRemove(person.id)}>
                      Remove
                    </button>
                  )
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <form onSubmit={add} className="card h-fit p-5">
        <h2 className="font-display text-2xl">Invite someone</h2>
        <p className="mt-1 text-sm text-mute">Choose their password and send it to them. There is no email invite.</p>
        <label className="mt-4 block">
          <span className="label">Name</span>
          <input className="field" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </label>
        <label className="mt-3 block">
          <span className="label">Email</span>
          <input className="field" type="email" required autoComplete="off" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </label>
        <label className="mt-3 block">
          <span className="label">Password</span>
          <input className="field" type="text" required minLength={8} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        </label>
        <label className="mt-3 block">
          <span className="label">Role</span>
          <select className="field" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as "MEMBER" | "ADMIN" })}>
            <option value="MEMBER">Member</option>
            <option value="ADMIN">Admin</option>
          </select>
        </label>
        {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
        <button className="btn btn-primary mt-4" type="submit" disabled={busy}>
          {busy ? "Adding…" : "Add to the team"}
        </button>
      </form>
    </div>
  );
}
