"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { formatStamp } from "@/lib/dates";
import { useCurrentUser } from "./Shell";
import { WorkReports } from "./WorkReports";
import { Skeleton } from "./ui";

type LinkJSON = { id: string; url: string; label: string };
type RequestJSON = { id: string; kind: "ISSUE" | "NEW_WORK"; body: string; createdAt: string; author: string; links: LinkJSON[] };
type ProjectJSON = {
  id: string;
  name: string;
  clientLabel: string;
  summary: string;
  status: string;
  clients: { id: string; name: string; email: string; role: string }[];
  requests: RequestJSON[];
};
type Person = { id: string; name: string; email: string; role: string };

export function ProjectsView() {
  const me = useCurrentUser();
  const [projects, setProjects] = useState<ProjectJSON[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", clientLabel: "", summary: "" });
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ projects: ProjectJSON[] }>("/api/projects");
    setProjects(data.projects);
    setSelected((current) => current || data.projects[0]?.id || null);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load projects"));
    if (me.role === "ADMIN") {
      api<{ users: Person[] }>("/api/team")
        .then((data) => setPeople(data.users))
        .catch(() => setPeople([]));
    }
  }, [me.role]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const created = await api<{ id: string }>("/api/projects", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", clientLabel: "", summary: "" });
      await load();
      setSelected(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the project");
    } finally {
      setBusy(false);
    }
  }

  async function grant(projectId: string, userId: string) {
    if (!userId) return;
    setError("");
    try {
      const data = await api<{ projects: ProjectJSON[] }>(`/api/projects/${projectId}/access`, {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setProjects(data.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not give access");
    }
  }

  if (!projects && !error) return <Skeleton className="h-80" />;
  const current = projects?.find((project) => project.id === selected) || null;

  return (
    <div data-testid="projects" className="mx-auto max-w-6xl">
      <h1 className="font-display text-4xl tracking-tight">Projects</h1>
      <p className="mt-1 max-w-2xl text-sm text-mute">
        Each project has a portal. The client signs in and sends text plus links to photos or video on Google Drive or another drive. Those files stay there.
      </p>
      {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
      <div className="mt-5 grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-3">
          {projects?.map((project) => (
            <button key={project.id} type="button" onClick={() => setSelected(project.id)} className={`card block w-full p-4 text-left ${project.id === selected ? "ring-2 ring-pine" : ""}`}>
              <p className="font-medium">{project.name}</p>
              <p className="text-sm text-mute">{project.clientLabel || "No client name"} · {project.requests.length} notes</p>
            </button>
          ))}
          {projects?.length === 0 ? <p className="text-sm text-mute">No projects yet.</p> : null}
          {me.role === "ADMIN" ? <form onSubmit={create} className="card p-4">
            <h2 className="font-display text-xl">New project</h2>
            <label className="mt-3 block"><span className="label">Project</span><input className="field" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
            <label className="mt-3 block"><span className="label">Client</span><input className="field" value={form.clientLabel} onChange={(event) => setForm({ ...form, clientLabel: event.target.value })} /></label>
            <label className="mt-3 block"><span className="label">Summary</span><textarea className="field" rows={3} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} /></label>
            <button className="btn btn-primary mt-3" disabled={busy}>{busy ? "Saving…" : "Create"}</button>
          </form> : null}
        </div>
        {current ? (
          <section className="card p-5">
            {me.role !== "CLIENT" ? (
              <label className="block max-w-xs">
                <span className="label">Status</span>
                <select
                  className="field"
                  value={current.status}
                  onChange={async (event) => {
                    const status = event.target.value;
                    setError("");
                    try {
                      const data = await api<{ projects: ProjectJSON[] }>(`/api/projects/${current.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ status }),
                      });
                      setProjects(data.projects);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not update the status");
                    }
                  }}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="PAUSED">Paused</option>
                  <option value="DONE">Done</option>
                </select>
              </label>
            ) : (
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">{current.status === "ACTIVE" ? "Active" : current.status}</p>
            )}
            <h2 className="font-display text-3xl">{current.name}</h2>
            <p className="mt-1 text-sm text-mute">{current.clientLabel}</p>
            {current.summary ? <p className="mt-3 text-sm leading-6">{current.summary}</p> : null}
            <div className="mt-4">
              <p className="label">People on this project</p>
              <p className="text-sm">{current.clients.length ? current.clients.map((client) => client.name).join(", ") : "None yet."}</p>
              {me.role === "ADMIN" && people.length ? (
                <select className="field mt-2 max-w-xs" defaultValue="" onChange={(event) => { grant(current.id, event.target.value); event.target.value = ""; }}>
                  <option value="">Assign a client or teammate</option>
                  {people.filter((person) => !current.clients.some((row) => row.id === person.id)).map((person) => (
                    <option key={person.id} value={person.id}>{person.name} · {person.role === "CLIENT" ? "Client" : person.role === "ADMIN" ? "Admin" : "Team"}</option>
                  ))}
                </select>
              ) : null}
            </div>
            {me.role !== "CLIENT" ? <div className="mt-6"><WorkReports projectId={current.id} /></div> : null}
            <h3 className="mt-6 font-display text-2xl">From the client</h3>
            <ul className="mt-3 space-y-4">
              {current.requests.length === 0 ? <li className="text-sm text-mute">Nothing sent yet.</li> : null}
              {current.requests.map((request) => (
                <li key={request.id} className="rounded-2xl border border-line p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mute">{request.kind === "ISSUE" ? "Issue" : "New work"} · {request.author} · {formatStamp(request.createdAt)}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{request.body}</p>
                  <ul className="mt-3 space-y-1">
                    {request.links.map((link) => (
                      <li key={link.id}>
                        <a className="text-sm font-medium text-pine" href={link.url} target="_blank" rel="noreferrer">
                          {link.label || link.url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}

