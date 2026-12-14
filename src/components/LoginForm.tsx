"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user = await api<{ role: string }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      router.replace(user.role === "CLIENT" ? "/portal" : "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in");
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      <section className="flex flex-col justify-between bg-sidebar px-6 py-8 text-[#f4efe4] md:px-12 md:py-12">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#b7c4bd]">Lahore</p>
          <h1 className="mt-4 max-w-md font-display text-4xl leading-tight md:text-5xl">The day's outreach, in one place.</h1>
          <p className="mt-4 max-w-sm text-sm leading-6 text-[#c5d0cb]">
            Client Desk is the shared board for H. M. Adil Hussain and his team. Follow-ups, direct contacts, and the message ready to send.
          </p>
        </div>
        <p className="mt-10 text-sm text-[#aeb8b2]">H. M. Adil Hussain · senior Flutter developer</p>
      </section>
      <section className="flex items-center bg-paper px-6 py-10 md:px-16">
        <form onSubmit={onSubmit} className="mx-auto w-full max-w-sm">
          <h2 className="font-display text-3xl">Sign in</h2>
          <p className="mt-2 text-sm text-mute">Use the email and password you were given.</p>
          <label className="mt-8 block">
            <span className="label">Email</span>
            <input className="field" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="mt-4 block">
            <span className="label">Password</span>
            <input className="field" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}
          <button className="btn btn-primary mt-6 w-full" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </div>
  );
}
