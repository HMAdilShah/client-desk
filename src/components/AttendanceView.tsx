"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client-api";
import { formatDateOnly, formatStamp } from "@/lib/dates";
import { useCurrentUser } from "./Shell";
import { Skeleton } from "./ui";

export type AttendanceJSON = {
  id: string | null;
  userId: string;
  name: string;
  role: "ADMIN" | "MEMBER";
  workDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  hasVoice: boolean;
  activities?: { at: string; kind: string; body: string }[];
};

type Board = {
  today: string;
  mine: AttendanceJSON | null;
  team: AttendanceJSON[];
  history: AttendanceJSON[];
  pay: { userId: string; name: string; monthlySalary: number; workingDays: number; paidHours: number; earned: number }[];
};

export function AttendanceStrip() {
  const [board, setBoard] = useState<Board | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setBoard(await api<Board>("/api/attendance"));
  }

  useEffect(() => {
    load().catch(() => setBoard(null));
  }, []);

  if (!board?.mine) return null;
  const mine = board.mine;

  async function checkIn() {
    setBusy(true);
    setError("");
    try {
      setBoard(await api<Board>("/api/attendance", { method: "POST" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check in");
    } finally {
      setBusy(false);
    }
  }

  if (!mine.checkInAt) {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pine/30 bg-pine-soft px-4 py-3">
        <div>
          <p className="font-medium">You have not checked in today</p>
          <p className="text-sm text-pine-dark">One tap when you start work.</p>
        </div>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={checkIn}>
          {busy ? "Checking in…" : "Check in"}
        </button>
        {error ? <p className="w-full text-sm text-clay">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3">
      <p className="text-sm">
        Checked in at <span className="font-medium">{formatStamp(mine.checkInAt)}</span>
        {mine.checkOutAt ? ` · out at ${formatStamp(mine.checkOutAt)}` : " · still in"}
        {mine.hasVoice ? " · voice note saved" : ""}
      </p>
      <a href="/attendance" className="text-sm font-medium text-pine">
        Attendance
      </a>
    </div>
  );
}

export function AttendanceView() {
  const me = useCurrentUser();
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    setBoard(await api<Board>("/api/attendance"));
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load attendance"));
  }, []);

  async function run(path: string, label: string) {
    setBusy(label);
    setError("");
    try {
      setBoard(await api<Board>(path, { method: "POST" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update attendance");
    } finally {
      setBusy("");
    }
  }

  if (error && !board) return <p className="text-sm text-clay">{error}</p>;
  if (!board) return <Skeleton className="h-80" />;

  const mine = board.mine;
  const inAt = mine?.checkInAt;
  const outAt = mine?.checkOutAt;

  return (
    <div data-testid="attendance" className="mx-auto max-w-5xl">
      <header className="mb-6">
        <p className="text-sm text-mute">{formatDateOnly(board.today)}</p>
        <h1 className="font-display text-4xl tracking-tight">Attendance</h1>
      </header>

      <section className="card p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">Today</p>
        <p className="mt-2 font-display text-3xl">
          {!inAt ? "Not checked in" : !outAt ? "You are in" : "Day closed"}
        </p>
        <p className="mt-1 text-sm text-mute">
          {inAt ? `In at ${formatTime(inAt)}` : "Check in from this page after you sign in."}
          {outAt && inAt ? ` · Out at ${formatTime(outAt)} · ${spanLabel(inAt, outAt)}` : ""}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" disabled={Boolean(inAt) || busy === "in"} onClick={() => run("/api/attendance", "in")}>
            {busy === "in" ? "Checking in…" : "Check in"}
          </button>
        </div>
        {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
      </section>

      <VoiceNote
        ready={Boolean(inAt)}
        saved={Boolean(mine?.hasVoice && mine.id)}
        attendanceId={mine?.id ?? null}
        canPlay={Boolean(mine?.hasVoice && mine.id && (me.role === "ADMIN" || mine.userId === me.id))}
        onSaved={load}
      />

      <section className="mt-4 card p-5">
        <h2 className="font-display text-2xl">This month</h2>
        <ul className="mt-4 divide-y divide-line">
          {(board.pay || []).map((row) => (
            <li key={row.userId} className="flex flex-wrap items-baseline justify-between gap-3 py-3">
              <div>
                {me.role === "ADMIN" ? <p className="font-medium">{row.name}</p> : null}
                <p className="text-sm text-mute">{row.paidHours} / {row.workingDays * 9} h</p>
              </div>
              <p className="font-display text-2xl tabular-nums">Rs {row.earned.toLocaleString("en-PK")}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 card p-5">
        <h2 className="font-display text-2xl">{me.role === "ADMIN" ? "Team today" : "Your attendance"}</h2>
        <ul className="mt-4 divide-y divide-line">
          {board.team.map((person) => (
            <li key={person.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{person.name}</p>
                <p className="text-sm text-mute">{statusLine(person)}</p>
                {person.activities?.length ? (
                  <ul className="mt-2 space-y-1 text-sm text-ink">
                    {person.activities.map((activity) => (
                      <li key={`${activity.at}-${activity.body}`}>{activity.body}</li>
                    ))}
                  </ul>
                ) : me.role === "ADMIN" ? (
                  <p className="mt-1 text-xs text-mute">No CRM activity logged today.</p>
                ) : null}
              </div>
              {person.hasVoice && person.id && (me.role === "ADMIN" || person.userId === me.id) ? (
                <audio controls preload="none" src={`/api/attendance/${person.id}/voice`} className="h-9 max-w-full" />
              ) : (
                <span className="text-xs text-mute">{person.hasVoice ? "Note saved" : "No voice note"}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 card p-5">
        <h2 className="font-display text-2xl">Last two weeks</h2>
        {board.history.length === 0 ? <p className="mt-3 text-sm text-mute">No attendance yet.</p> : null}
        <ul className="mt-3 divide-y divide-line">
          {board.history.map((row) => (
            <li key={`${row.userId}-${row.workDate}-${row.id}`} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm">
              <span className="font-medium">{row.name}</span>
              <span className="text-mute">
                {formatDateOnly(row.workDate)} · {statusLine(row)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function VoiceNote({
  ready,
  saved,
  attendanceId,
  canPlay,
  onSaved,
}: {
  ready: boolean;
  saved: boolean;
  attendanceId: string | null;
  canPlay: boolean;
  onSaved: () => Promise<void>;
}) {
  const [phase, setPhase] = useState<"idle" | "recording" | "preview" | "saving">("idle");
  const [seconds, setSeconds] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const blob = useRef<Blob | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearInterval(timer.current);
      if (preview) URL.revokeObjectURL(preview);
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, [preview]);

  async function start() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const rec = new MediaRecorder(stream, { mimeType: mime });
      chunks.current = [];
      rec.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const next = new Blob(chunks.current, { type: rec.mimeType || mime });
        blob.current = next;
        setPreview(URL.createObjectURL(next));
        setPhase("preview");
      };
      rec.start();
      recorder.current = rec;
      setSeconds(0);
      setPhase("recording");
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
  }

  function stop() {
    if (timer.current) window.clearInterval(timer.current);
    recorder.current?.stop();
  }

  async function save() {
    const file = blob.current;
    if (!file) return;
    setPhase("saving");
    setError("");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      const size = 0x8000;
      for (let i = 0; i < bytes.length; i += size) {
        binary += String.fromCharCode(...bytes.subarray(i, i + size));
      }
      await api("/api/attendance/voice", {
        method: "POST",
        body: JSON.stringify({ audioBase64: btoa(binary), mimeType: file.type || "audio/webm" }),
      });
      setPhase("idle");
      setPreview(null);
      blob.current = null;
      await onSaved();
    } catch (err) {
      setPhase("preview");
      setError(err instanceof Error ? err.message : "Could not save the note");
    }
  }

  return (
    <section className="card mt-4 p-5">
      <h2 className="font-display text-2xl">End of day</h2>
      <p className="mt-1 text-sm text-mute">Say what you worked on. A couple of minutes is enough. You can record again and replace it.</p>
      {saved && canPlay && attendanceId ? (
        <audio controls preload="none" src={`/api/attendance/${attendanceId}/voice`} className="mt-4 w-full" />
      ) : null}
      {!ready ? <p className="mt-4 text-sm text-mute">Check in first, then record the note when the day is done.</p> : null}
      {phase === "recording" ? (
        <div className="mt-4 flex items-center gap-3">
          <span className="inline-flex h-3 w-3 animate-pulse rounded-full bg-clay" />
          <span className="font-medium tabular-nums">{formatClock(seconds)}</span>
          <button type="button" className="btn btn-ghost" onClick={stop}>
            Stop
          </button>
        </div>
      ) : null}
      {phase === "preview" && preview ? (
        <div className="mt-4 space-y-3">
          <audio controls src={preview} className="w-full" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={save}>
              Save note
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => { setPreview(null); setPhase("idle"); }}>
              Discard
            </button>
          </div>
        </div>
      ) : null}
      {ready && (phase === "idle" || phase === "saving") ? (
        <button type="button" className="btn btn-primary mt-4" disabled={phase === "saving"} onClick={start}>
          {phase === "saving" ? "Saving…" : saved ? "Record again" : "Record voice note"}
        </button>
      ) : null}
      {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
    </section>
  );
}

function statusLine(person: AttendanceJSON) {
  if (!person.checkInAt) return "Not in";
  if (!person.checkOutAt) return `In since ${formatTime(person.checkInAt)}`;
  return `${formatTime(person.checkInAt)} – ${formatTime(person.checkOutAt)} · ${spanLabel(person.checkInAt, person.checkOutAt)}`;
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Karachi",
  }).format(new Date(iso));
}

function spanLabel(checkIn: string | null, checkOut: string | null) {
  if (!checkIn || !checkOut) return "";
  const mins = Math.max(0, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 60000));
  if (mins < 1) return "under a minute";
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m`;
}

function formatClock(total: number) {
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
