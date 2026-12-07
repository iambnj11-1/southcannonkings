"use client";

import Link from "next/link";
import { useState } from "react";

/** Shown in place of every screen once you are dead. The only ways forward are the Memorial and a new life. */
export function DeathScreen({ name }: { name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function begin() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/rebirth", { method: "POST" });
    const body = (await response.json().catch(() => ({}))) as { ok?: boolean; reason?: string };
    if (!body.ok) {
      setBusy(false);
      setError(body.reason ?? "Something went wrong.");
      return;
    }
    window.location.href = "/create";
  }

  return (
    <div className="screen death-screen">
      <article className="card accent">
        <p className="eyebrow">Game over</p>
        <h2>{name} is dead</h2>
        <p>Your health hit zero. The crib is quiet. Your name goes on the Memorial, and the crew carries on without you.</p>
        <div className="card-row">
          <button type="button" className="primary-button" disabled={busy} onClick={begin}>{busy ? "…" : "Start a new life"}</button>
          <Link className="btn-link" href="/memorial">Memorial</Link>
        </div>
        {error && <p role="alert">{error}</p>}
      </article>
    </div>
  );
}
