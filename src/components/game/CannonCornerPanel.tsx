"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CANNON_CORNER_ITEMS } from "@/server/catalog/recovery";
import { RECOVERY_PASS_COST } from "@/server/catalog/economy";
import { RoomTabs } from "@/components/game/RoomTabs";
import { useToast } from "@/components/shared/useToast";

export function CannonCornerPanel() {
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
      <RoomTabs active="corner" />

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
