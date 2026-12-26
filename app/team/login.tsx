"use client";
import { useState } from "react";
import Mark from "../mark";
export default function Login() {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <main className="login">
      <form className="card" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError("");
        const password = new FormData(e.currentTarget).get("password");
        const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) }).catch(() => null);
        if (r?.ok) return location.reload();
        setError(r ? (await r.json().catch(() => ({}))).error ?? "Sign-in failed." : "Couldn't connect. Try again."); setBusy(false);
      }}>
        <a className="logo" href="/"><Mark />Launchpad</a><h1>Sign in to your team</h1>
        <label>Password<input name="password" type="password" autoComplete="current-password" required autoFocus /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
