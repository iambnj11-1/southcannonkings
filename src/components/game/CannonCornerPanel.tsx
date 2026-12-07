"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HEALTH_ITEMS, clinicCost } from "@/server/catalog/health";
import { CANNON_CORNER_ITEMS } from "@/server/catalog/recovery";
import { RECOVERY_PASS_COST } from "@/server/catalog/economy";
import { useToast } from "@/components/shared/useToast";

export function CannonCornerPanel({ health, maxHealth, level }: { health: number; maxHealth: number; level: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { toast, show } = useToast();

  async function post(url: string, body: unknown, success: (result: Record<string, unknown>) => string) {
    setBusy(true);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    show(result.ok ? success(result) : String(result.reason));
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Cannon Corner</h1>
        <p className="eyebrow">Food &amp; supplies</p>
      </div>

      {CANNON_CORNER_ITEMS.map((item) => (
        <article className="row-card" key={item.key}>
          <div>
            <h3>{item.name}</h3>
            <div className="chips"><span>{item.description}</span></div>
          </div>
          <button
            className="secondary-button compact"
            type="button"
            disabled={busy}
            onClick={() => post("/api/cannon-corner", { item: item.key }, (result) => `Recovery complete. Energy: ${result.energy}.`)}
          >
            ${item.cost}
          </button>
        </article>
      ))}

      <div className="screen-title">
        <h2>Health</h2>
        <p className="eyebrow">{health} / {maxHealth}</p>
      </div>
      {HEALTH_ITEMS.map((item) => (
        <article className="row-card" key={item.key}>
          <div>
            <h3>{item.name}</h3>
            <div className="chips"><span>{item.description}</span></div>
          </div>
          <button
            className="secondary-button compact"
            type="button"
            disabled={busy || health >= maxHealth}
            onClick={() => post("/api/clinic", { action: "item", item: item.key }, (result) => `Patched up. Health: ${result.health}.`)}
          >
            ${item.cost}
          </button>
        </article>
      ))}
      <article className="row-card">
        <div>
          <h3>Clinic</h3>
          <div className="chips"><span>Full treatment, no waiting. The price grows with your level.</span></div>
        </div>
        <button
          className="primary-button compact"
          type="button"
          disabled={busy || health >= maxHealth}
          onClick={() => post("/api/clinic", { action: "clinic" }, (result) => `Good as new. Health: ${result.health}.`)}
        >
          {health >= maxHealth ? "Healthy" : `$${clinicCost(maxHealth - health, level).toLocaleString()}`}
        </button>
      </article>

      <article className="row-card">
        <div>
          <h3>Recovery Pass</h3>
          <div className="chips"><span>Cold Water $18 → $14 · Breakfast $42 → $34</span></div>
        </div>
        <button
          className="primary-button compact"
          type="button"
          disabled={busy}
          onClick={() => post("/api/chop-shop/upgrade", { upgrade: "recovery" }, (result) => `Recovery Pass purchased for $${result.cost}.`)}
        >
          ${RECOVERY_PASS_COST}
        </button>
      </article>
      {toast}
    </div>
  );
}
