"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { formatDateOnly, karachiDate } from "@/lib/dates";
import { useCurrentUser } from "./Shell";

type Report = {
  id: string;
  userId: string;
  name: string;
  projectId: string | null;
  projectName: string;
  workDate: string;
  body: string;
};

type Project = { id: string; name: string };

export function WorkReports({ projectId }: { projectId?: string }) {
  const me = useCurrentUser();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [body, setBody] = useState("");
  const [chosen, setChosen] = useState(projectId || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ reports: Report[] }>("/api/work");
    setReports(projectId ? data.reports.filter((row) => row.projectId === projectId) : data.reports);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load reports"));
    if (!projectId) {
      api<{ projects: Project[] }>("/api/projects")
        .then((data) => setProjects(data.projects))
        .catch(() => setProjects([]));
    }
  }, [projectId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api<{ reports: Report[] }>("/api/work", {
        method: "POST",
        body: JSON.stringify({ body, projectId: projectId || chosen || null, workDate: karachiDate() }),
      });
      setReports(projectId ? data.reports.filter((row) => row.projectId === projectId) : data.reports);
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the report");
    } finally {
      setBusy(false);
    }
  }

  const needsProject = me.duty === "DELIVERY" && !projectId;

  return (
    <section className="card p-5">
      <h2 className="font-display text-2xl">Daily work report</h2>
      <p className="mt-1 text-sm text-mute">
        {me.role === "ADMIN"
          ? "File your own day here. Below that, you see every person's reports."
          : "This is your report only. The admin sees the whole team."}
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        {!projectId ? (
          <label className="block max-w-sm">
            <span className="label">{needsProject ? "Assigned project" : "Project, if this work belongs to one"}</span>
            <select className="field" value={chosen} required={needsProject} onChange={(event) => setChosen(event.target.value)}>
              <option value="">{needsProject ? "Choose a project" : "No project"}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="block">
          <span className="label">What you did today</span>
          <textarea className="field" rows={4} required value={body} onChange={(event) => setBody(event.target.value)} />
        </label>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save today's report"}</button>
      </form>
      {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
      <ul className="mt-5 divide-y divide-line">
        {(reports || []).map((row) => (
          <li key={row.id} className="py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mute">
              {me.role === "ADMIN" ? `${row.name} · ` : ""}
              {formatDateOnly(row.workDate)}
              {row.projectName ? ` · ${row.projectName}` : ""}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{row.body}</p>
          </li>
        ))}
        {reports && reports.length === 0 ? <li className="py-3 text-sm text-mute">No reports in the last 30 days.</li> : null}
      </ul>
    </section>
  );
}
