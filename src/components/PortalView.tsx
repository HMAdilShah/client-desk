"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client-api";
import { formatStamp } from "@/lib/dates";
import { Skeleton } from "./ui";

type LinkJSON = { id: string; url: string; label: string };
type RequestJSON = { id: string; kind: "ISSUE" | "NEW_WORK"; body: string; createdAt: string; links: LinkJSON[] };
type ProjectJSON = { id: string; name: string; clientLabel: string; summary: string; requests: RequestJSON[] };

export function PortalView({ name }: { name: string }) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectJSON[] | null>(null);
  const [projectId, setProjectId] = useState("");
  const [kind, setKind] = useState<"ISSUE" | "NEW_WORK">("ISSUE");
  const [body, setBody] = useState("");
  const [links, setLinks] = useState<{ url: string; label: string }[]>([{ url: "", label: "" }]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ projects: ProjectJSON[] }>("/api/projects");
    setProjects(data.projects);
    setProjectId((current) => current || data.projects[0]?.id || "");
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load your projects"));
  }, []);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!projectId) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/portal/requests", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          kind,
          body,
          links: links.filter((link) => link.url.trim()),
        }),
      });
      setBody("");
      setLinks([{ url: "", label: "" }]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send that");
    } finally {
      setBusy(false);
    }
  }

  const project = projects?.find((item) => item.id === projectId) || null;

  return (
    <div data-testid="portal" className="min-h-dvh bg-paper">
      <header className="flex items-center justify-between border-b border-line px-4 py-4 md:px-8">
        <div>
          <p className="font-display text-2xl leading-none">Zephyr Solutions</p>
          <p className="mt-1 text-xs text-mute">{name} · client portal</p>
        </div>
        <button type="button" className="text-sm font-medium text-pine" onClick={logout}>Sign out</button>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 md:px-0">
        <h1 className="font-display text-4xl tracking-tight">Your projects</h1>
        <p className="mt-1 text-sm text-mute">
          Describe an issue or new work. For photos and video, paste a Google Drive or other link. The file stays in that drive.
        </p>
        {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
        {!projects ? <Skeleton className="mt-6 h-40" /> : null}
        {projects?.length === 0 ? <p className="mt-6 text-sm text-mute">No project is assigned to this login yet.</p> : null}
        {projects && projects.length > 0 ? (
          <>
            <label className="mt-5 block max-w-sm">
              <span className="label">Project</span>
              <select className="field" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                {projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <form onSubmit={send} className="card mt-4 p-5">
              <div className="flex gap-2">
                <button type="button" className={`rounded-full px-3 py-1.5 text-sm font-medium ${kind === "ISSUE" ? "bg-ink text-paper" : "bg-paper"}`} onClick={() => setKind("ISSUE")}>Issue</button>
                <button type="button" className={`rounded-full px-3 py-1.5 text-sm font-medium ${kind === "NEW_WORK" ? "bg-ink text-paper" : "bg-paper"}`} onClick={() => setKind("NEW_WORK")}>New work</button>
              </div>
              <label className="mt-4 block">
                <span className="label">What should we do?</span>
                <textarea className="field min-h-28" required value={body} onChange={(event) => setBody(event.target.value)} placeholder="Describe the issue or the new work" />
              </label>
              <div className="mt-4 space-y-2">
                <p className="label">Drive links</p>
                {links.map((link, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-[1fr_160px]">
                    <input className="field" placeholder="https://drive.google.com/..." value={link.url} onChange={(event) => setLinks(links.map((item, i) => i === index ? { ...item, url: event.target.value } : item))} />
                    <input className="field" placeholder="Label" value={link.label} onChange={(event) => setLinks(links.map((item, i) => i === index ? { ...item, label: event.target.value } : item))} />
                  </div>
                ))}
                <button type="button" className="btn btn-ghost" onClick={() => setLinks([...links, { url: "", label: "" }])}>Add another link</button>
              </div>
              <button className="btn btn-primary mt-4" disabled={busy || !projectId}>{busy ? "Sending…" : "Send"}</button>
            </form>
            <section className="mt-6">
              <h2 className="font-display text-2xl">{project?.name}</h2>
              <ul className="mt-3 space-y-3">
                {project?.requests.length === 0 ? <li className="text-sm text-mute">You have not sent anything on this project yet.</li> : null}
                {project?.requests.map((request) => (
                  <li key={request.id} className="card p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mute">{request.kind === "ISSUE" ? "Issue" : "New work"} · {formatStamp(request.createdAt)}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{request.body}</p>
                    <ul className="mt-3 space-y-1">
                      {request.links.map((link) => (
                        <li key={link.id}>
                          <a className="text-sm font-medium text-pine" href={link.url} target="_blank" rel="noreferrer">{link.label || link.url}</a>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
