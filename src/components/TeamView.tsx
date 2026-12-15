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
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "MEMBER" as "MEMBER" | "ADMIN",
    duty: "DELIVERY" as "DELIVERY" | "OUTREACH" | "ALL",
  });
  const [clientForm, setClientForm] = useState({ name: "", email: "", password: "", projectIds: [] as string[] });
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);

  async function load() {
    const data = await api<{ users: PersonJSON[] }>("/api/team");
    setPeople(data.users);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load the team"));
    api<{ projects: { id: string; name: string }[] }>("/api/projects")
      .then((data) => setProjects(data.projects))
      .catch(() => setProjects([]));
  }, []);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/team", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", email: "", password: "", role: "MEMBER", duty: "DELIVERY" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add them");
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(id: string, value: string) {
    const [role, duty] = value.split(":") as ["ADMIN" | "MEMBER", "ALL" | "OUTREACH" | "DELIVERY"];
    setError("");
    try {
      const result = await api<{ selfChanged?: boolean }>(`/api/team/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ role, duty }),
      });
      if (result.selfChanged) {
        window.location.assign("/");
        return;
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change that role");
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

  async function addClient(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/team", { method: "POST", body: JSON.stringify({ ...clientForm, role: "CLIENT" }) });
      setClientForm({ name: "", email: "", password: "", projectIds: [] });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the client");
    } finally {
      setBusy(false);
    }
  }

  if (!people && !error) return <Skeleton className="h-64" />;
  const staff = people?.filter((person) => person.role !== "CLIENT") || [];
  const clients = people?.filter((person) => person.role === "CLIENT") || [];

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <section>
        <h1 className="font-display text-4xl tracking-tight">Team</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-mute">
          This is your admin login. Create each teammate here. Turn on new leads for every person who should receive them. Several people can receive the same new leads.
        </p>
        <ul className="mt-5 space-y-3">
          {staff.map((person) => (
            <li key={person.id} className="card flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium">{person.name}</p>
                <p className="text-sm text-mute">{person.email}</p>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <span className="text-mute">Monthly salary</span>
                  <input
                    className="field w-32 py-1.5"
                    type="number"
                    min={0}
                    defaultValue={person.monthlySalary || ""}
                    onBlur={async (event) => {
                      const monthlySalary = Math.max(0, Math.round(Number(event.target.value) || 0));
                      if (monthlySalary === person.monthlySalary) return;
                      setError("");
                      try {
                        await api(`/api/team/${person.id}`, { method: "PATCH", body: JSON.stringify({ monthlySalary }) });
                        await load();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Could not save the salary");
                      }
                    }}
                  />
                </label>
              </div>
              <div className="flex items-center gap-2">
                {person.role === "ADMIN" || person.duty === "OUTREACH" || person.receivesNewLeads ? (
                  <button
                    type="button"
                    className="btn btn-ghost px-3 py-1.5 text-xs"
                    onClick={async () => {
                      setError("");
                      try {
                        await api(`/api/team/${person.id}`, { method: "PATCH" });
                        await load();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Could not update that");
                      }
                    }}
                  >
                    {person.receivesNewLeads ? "Stop new leads" : "Send new leads here"}
                  </button>
                ) : null}
                <label className="sr-only" htmlFor={`role-${person.id}`}>Role for {person.name}</label>
                <select
                  id={`role-${person.id}`}
                  className="field w-auto py-1.5 text-xs"
                  value={person.role === "ADMIN" ? "ADMIN:ALL" : person.duty === "OUTREACH" ? "MEMBER:OUTREACH" : "MEMBER:DELIVERY"}
                  onChange={(event) => changeRole(person.id, event.target.value)}
                >
                  <option value="MEMBER:OUTREACH">Marketing manager</option>
                  <option value="MEMBER:DELIVERY">Developer</option>
                  <option value="ADMIN:ALL">Admin</option>
                </select>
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
          <select
            className="field"
            value={`${form.role}:${form.duty}`}
            onChange={(event) => {
              const [role, duty] = event.target.value.split(":") as ["MEMBER" | "ADMIN", "DELIVERY" | "OUTREACH" | "ALL"];
              setForm({ ...form, role, duty });
            }}
          >
            <option value="MEMBER:OUTREACH">Marketing manager</option>
            <option value="MEMBER:DELIVERY">Developer</option>
            <option value="ADMIN:ALL">Admin</option>
          </select>
        </label>
        {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
        <button className="btn btn-primary mt-4" type="submit" disabled={busy}>
          {busy ? "Adding…" : "Add to the team"}
        </button>
      </form>
      <section className="card p-5 lg:col-span-2">
        <h2 className="font-display text-2xl">Client logins</h2>
        <p className="mt-1 text-sm text-mute">A client only sees the projects you assign. They can send issues and new work from their portal.</p>
        <ul className="mt-4 space-y-2">
          {clients.length === 0 ? <li className="text-sm text-mute">No client logins yet.</li> : null}
          {clients.map((person) => (
            <li key={person.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
              <div>
                <p className="font-medium">{person.name}</p>
                <p className="text-sm text-mute">{person.email}</p>
              </div>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => remove(person.id)}>Remove</button>
            </li>
          ))}
        </ul>
        <form onSubmit={addClient} className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="block"><span className="label">Name</span><input className="field" required value={clientForm.name} onChange={(event) => setClientForm({ ...clientForm, name: event.target.value })} /></label>
          <label className="block"><span className="label">Email</span><input className="field" type="email" required value={clientForm.email} onChange={(event) => setClientForm({ ...clientForm, email: event.target.value })} /></label>
          <label className="block"><span className="label">Password</span><input className="field" required minLength={8} value={clientForm.password} onChange={(event) => setClientForm({ ...clientForm, password: event.target.value })} /></label>
          <fieldset className="block">
            <legend className="label">Projects</legend>
            <div className="space-y-1">
              {projects.length === 0 ? <p className="text-sm text-mute">Create a project first.</p> : null}
              {projects.map((project) => (
                <label key={project.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={clientForm.projectIds.includes(project.id)}
                    onChange={(event) => {
                      const projectIds = event.target.checked
                        ? [...clientForm.projectIds, project.id]
                        : clientForm.projectIds.filter((id) => id !== project.id);
                      setClientForm({ ...clientForm, projectIds });
                    }}
                  />
                  {project.name}
                </label>
              ))}
            </div>
          </fieldset>
          <button className="btn btn-primary md:col-span-2" disabled={busy}>{busy ? "Adding…" : "Create client login"}</button>
        </form>
      </section>
    </div>
  );
}
