"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client-api";
import { formatDateOnly, karachiDate } from "@/lib/dates";
import { useCurrentUser } from "./Shell";

type Report = {
  id: string;
  userId: string;
  name: string;
  projectId: string | null;
  projectName: string;
  duty: "ALL" | "OUTREACH" | "DELIVERY";
  workDate: string;
  body: string;
  hasVoice: boolean;
};

type Project = { id: string; name: string };

export function WorkReports({ projectId, month }: { projectId?: string; month?: string }) {
  const me = useCurrentUser();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [body, setBody] = useState("");
  const [chosen, setChosen] = useState(projectId || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"idle" | "recording" | "preview">("idle");
  const [seconds, setSeconds] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);
  const blob = useRef<Blob | null>(null);

  const period = month || karachiDate().slice(0, 7);

  async function load() {
    const data = await api<{ reports: Report[] }>(`/api/work?month=${period}`);
    setReports(projectId ? data.reports.filter((row) => row.projectId === projectId) : data.reports);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load reports"));
    if (!projectId) {
      api<{ projects: Project[] }>("/api/projects")
        .then((data) => setProjects(data.projects))
        .catch(() => setProjects([]));
    }
  }, [projectId, period]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      let audioBase64: string | undefined;
      let mimeType: string | undefined;
      const file = blob.current;
      if (file) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        audioBase64 = btoa(binary);
        mimeType = file.type || "audio/webm";
      }
      const data = await api<{ reports: Report[] }>("/api/work", {
        method: "POST",
        body: JSON.stringify({ body, projectId: projectId || chosen || null, workDate: karachiDate(), audioBase64, mimeType }),
      });
      setReports(projectId ? data.reports.filter((row) => row.projectId === projectId) : data.reports.filter((row) => row.workDate.startsWith(period)));
      setBody("");
      setPreview(null);
      setPhase("idle");
      blob.current = null;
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
          <textarea className="field" rows={4} value={body} onChange={(event) => setBody(event.target.value)} />
        </label>
        <div>
          <span className="label">Voice note</span>
          {phase === "recording" ? (
            <div className="mt-2 flex items-center gap-3">
              <span className="inline-flex h-3 w-3 animate-pulse rounded-full bg-clay" />
              <span className="font-medium tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
              <button type="button" className="btn btn-ghost" onClick={() => { if (timer.current) window.clearInterval(timer.current); recorder.current?.stop(); }}>Stop</button>
            </div>
          ) : null}
          {phase === "preview" && preview ? <audio controls src={preview} className="mt-2 w-full" /> : null}
          {phase !== "recording" ? (
            <button
              type="button"
              className="btn btn-ghost mt-2"
              onClick={async () => {
                setError("");
                try {
                  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                  const rec = new MediaRecorder(stream);
                  const chunks: Blob[] = [];
                  rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
                  rec.onstop = () => {
                    stream.getTracks().forEach((track) => track.stop());
                    const file = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
                    blob.current = file;
                    setPreview(URL.createObjectURL(file));
                    setPhase("preview");
                  };
                  recorder.current = rec;
                  setSeconds(0);
                  setPhase("recording");
                  rec.start();
                  timer.current = window.setInterval(() => {
                    setSeconds((value) => {
                      if (value >= 179) {
                        rec.stop();
                        if (timer.current) window.clearInterval(timer.current);
                        return 180;
                      }
                      return value + 1;
                    });
                  }, 1000);
                } catch {
                  setError("Allow the microphone, then try the recording again.");
                }
              }}
            >
              {preview ? "Record again" : "Record voice note"}
            </button>
          ) : null}
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save today's report"}</button>
      </form>
      {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
      <div className="mt-5 space-y-6">
        {grouped(reports || [], me.role === "ADMIN" && !projectId).map((group) => (
          <section key={group.name}>
            {me.role === "ADMIN" && !projectId ? <h3 className="font-display text-xl">{group.name}</h3> : null}
            <ul className="divide-y divide-line">
              {group.rows.map((row) => (
                <li key={row.id} className="py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mute">
                    {formatDateOnly(row.workDate)}
                    {row.projectName ? ` · ${row.projectName}` : ""}
                  </p>
                  {row.body ? <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{row.body}</p> : null}
                  {row.hasVoice && (me.role === "ADMIN" || row.userId === me.id) ? (
                    <audio controls preload="none" src={`/api/work/${row.id}/voice`} className="mt-2 w-full" />
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {reports && reports.length === 0 ? <p className="text-sm text-mute">No reports.</p> : null}
      </div>
    </section>
  );
}

function grouped(rows: Report[], byPerson: boolean) {
  if (!byPerson) return [{ name: "", rows }];
  const order: string[] = [];
  const map = new Map<string, Report[]>();
  for (const row of rows) {
    if (!map.has(row.userId)) {
      map.set(row.userId, []);
      order.push(row.userId);
    }
    map.get(row.userId)?.push(row);
  }
  return order.map((id) => ({ name: map.get(id)?.[0]?.name || "", rows: map.get(id) || [] }));
}
