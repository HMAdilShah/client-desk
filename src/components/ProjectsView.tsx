"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { formatStamp } from "@/lib/dates";
import { useCurrentUser } from "./Shell";
import { Skeleton } from "./ui";

type FileJSON = { id: string; name: string; mimeType: string; size: number };
type RequestJSON = { id: string; kind: "ISSUE" | "NEW_WORK"; body: string; createdAt: string; author: string; files: FileJSON[] };
type ProjectJSON = {
  id: string;
  name: string;
  clientLabel: string;
  summary: string;
  status: string;
  clients: { id: string; name: string; email: string }[];
  requests: RequestJSON[];
};
type Person = { id: string; name: string; email: string; role: string };

export function ProjectsView() {
  const me = useCurrentUser();
  const [projects, setProjects] = useState<ProjectJSON[] | null>(null);
  const [clients, setClients] = useState<Person[]>([]);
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
        .then((data) => setClients(data.users.filter((user) => user.role === "CLIENT")))
        .catch(() => setClients([]));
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
        Each project has a portal. The client signs in and can send text, photos, short videos, and a voice note.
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
          <form onSubmit={create} className="card p-4">
            <h2 className="font-display text-xl">New project</h2>
            <label className="mt-3 block"><span className="label">Project</span><input className="field" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
            <label className="mt-3 block"><span className="label">Client</span><input className="field" value={form.clientLabel} onChange={(event) => setForm({ ...form, clientLabel: event.target.value })} /></label>
            <label className="mt-3 block"><span className="label">Summary</span><textarea className="field" rows={3} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} /></label>
            <button className="btn btn-primary mt-3" disabled={busy}>{busy ? "Saving…" : "Create"}</button>
          </form>
        </div>
        {current ? (
          <section className="card p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">{current.status === "ACTIVE" ? "Active" : current.status}</p>
            <h2 className="font-display text-3xl">{current.name}</h2>
            <p className="mt-1 text-sm text-mute">{current.clientLabel}</p>
            {current.summary ? <p className="mt-3 text-sm leading-6">{current.summary}</p> : null}
            <div className="mt-4">
              <p className="label">Client logins</p>
              <p className="text-sm">{current.clients.length ? current.clients.map((client) => client.name).join(", ") : "None yet. Add one on Team."}</p>
              {me.role === "ADMIN" && clients.length ? (
                <select className="field mt-2 max-w-xs" defaultValue="" onChange={(event) => { grant(current.id, event.target.value); event.target.value = ""; }}>
                  <option value="">Give a client access</option>
                  {clients.filter((client) => !current.clients.some((row) => row.id === client.id)).map((client) => (
                    <option key={client.id} value={client.id}>{client.name}</option>
                  ))}
                </select>
              ) : null}
            </div>
            <h3 className="mt-6 font-display text-2xl">From the client</h3>
            <ul className="mt-3 space-y-4">
              {current.requests.length === 0 ? <li className="text-sm text-mute">Nothing sent yet.</li> : null}
              {current.requests.map((request) => (
                <li key={request.id} className="rounded-2xl border border-line p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mute">{request.kind === "ISSUE" ? "Issue" : "New work"} · {request.author} · {formatStamp(request.createdAt)}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{request.body}</p>
                  <div className="mt-3 space-y-2">
                    {request.files.map((file) => <FilePreview key={file.id} file={file} />)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}

function FilePreview({ file }: { file: FileJSON }) {
  const src = `/api/files/${file.id}`;
  if (file.mimeType.startsWith("image/")) return <img src={src} alt={file.name} className="max-h-64 rounded-xl border border-line" />;
  if (file.mimeType.startsWith("audio/")) return <audio controls preload="none" src={src} className="w-full" />;
  if (file.mimeType.startsWith("video/")) return <video controls preload="none" src={src} className="max-h-64 w-full rounded-xl" />;
  return <a className="text-sm font-medium text-pine" href={src}>{file.name}</a>;
}
