"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client-api";
import { formatStamp } from "@/lib/dates";
import { Skeleton } from "./ui";

type FileJSON = { id: string; name: string; mimeType: string; size: number };
type RequestJSON = { id: string; kind: "ISSUE" | "NEW_WORK"; body: string; createdAt: string; author: string; files: FileJSON[] };
type ProjectJSON = { id: string; name: string; clientLabel: string; summary: string; requests: RequestJSON[] };

export function PortalView({ name }: { name: string }) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectJSON[] | null>(null);
  const [projectId, setProjectId] = useState("");
  const [kind, setKind] = useState<"ISSUE" | "NEW_WORK">("ISSUE");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);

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

  async function startVoice() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const rec = new MediaRecorder(stream, { mimeType: mime });
      const chunks: Blob[] = [];
      rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || mime });
        setFiles((current) => [...current, new File([blob], "voice-note.webm", { type: blob.type })]);
        setRecording(false);
      };
      rec.start();
      recorder.current = rec;
      setRecording(true);
    } catch {
      setError("Allow the microphone to record a voice note.");
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!projectId) return;
    const tooBig = files.find((file) => file.size > 2.5 * 1024 * 1024);
    if (tooBig) {
      setError(`${tooBig.name} is over 2.5 MB. Send a smaller file.`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const created = await api<{ id: string }>("/api/portal/requests", {
        method: "POST",
        body: JSON.stringify({ projectId, kind, body }),
      });
      for (const file of files) {
        await api(`/api/portal/requests/${created.id}/files`, {
          method: "POST",
          body: JSON.stringify({ name: file.name, mimeType: file.type || "application/octet-stream", audioBase64: await fileToBase64(file) }),
        });
      }
      setBody("");
      setFiles([]);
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
          <p className="font-display text-2xl leading-none">Client Desk</p>
          <p className="mt-1 text-xs text-mute">{name}</p>
        </div>
        <button type="button" className="text-sm font-medium text-pine" onClick={logout}>Sign out</button>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 md:px-0">
        <h1 className="font-display text-4xl tracking-tight">Your projects</h1>
        <p className="mt-1 text-sm text-mute">Send an issue or new work with text, a photo, a short video, or a voice note. Each file must be under 2.5 MB.</p>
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
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="btn btn-ghost cursor-pointer">
                  Add image or video
                  <input className="hidden" type="file" accept="image/*,video/*,application/pdf" multiple onChange={(event) => {
                    setFiles((current) => [...current, ...Array.from(event.target.files || [])]);
                    event.target.value = "";
                  }} />
                </label>
                {recording ? (
                  <button type="button" className="btn btn-danger" onClick={() => recorder.current?.stop()}>Stop voice note</button>
                ) : (
                  <button type="button" className="btn btn-ghost" onClick={startVoice}>Record voice note</button>
                )}
              </div>
              {files.length ? (
                <ul className="mt-3 text-sm text-mute">
                  {files.map((file, index) => <li key={`${file.name}-${index}`}>{file.name} · {Math.ceil(file.size / 1024)} KB</li>)}
                </ul>
              ) : null}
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
                    <div className="mt-3 space-y-2">
                      {request.files.map((file) => {
                        const src = `/api/files/${file.id}`;
                        if (file.mimeType.startsWith("image/")) return <img key={file.id} src={src} alt={file.name} className="max-h-56 rounded-xl" />;
                        if (file.mimeType.startsWith("audio/")) return <audio key={file.id} controls preload="none" src={src} className="w-full" />;
                        if (file.mimeType.startsWith("video/")) return <video key={file.id} controls preload="none" src={src} className="max-h-56 w-full rounded-xl" />;
                        return <a key={file.id} className="text-sm font-medium text-pine" href={src}>{file.name}</a>;
                      })}
                    </div>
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

async function fileToBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const size = 0x8000;
  for (let index = 0; index < bytes.length; index += size) {
    binary += String.fromCharCode(...bytes.subarray(index, index + size));
  }
  return btoa(binary);
}
