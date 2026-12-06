"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CANNON_CORNER_ITEMS } from "@/server/catalog/recovery";
import { RECOVERY_PASS_COST } from "@/server/catalog/economy";

export function CannonCornerPanel() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function buyItem(item: string) {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/cannon-corner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item }),
    });
    const result = await response.json();
    setMessage(result.ok ? `Recovery complete. Energy: ${result.energy}.` : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  async function buyRecoveryPass() {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/chop-shop/upgrade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upgrade: "recovery" }),
    });
    const result = await response.json();
    setMessage(result.ok ? `Recovery Pass purchased for $${result.cost}.` : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="detail-page">
      <header className="detail-header">
        <div>
          <p className="eyebrow">South Cannon · Cannon Corner</p>
          <h1>Food & Supplies</h1>
        </div>
      </header>
      <div className="safe-house-grid">
        {CANNON_CORNER_ITEMS.map((item) => (
          <section className="safe-house-card" key={item.key}>
            <p className="eyebrow">${item.cost}</p>
            <h2>{item.name}</h2>
            <p>{item.description}</p>
            <button className="secondary-button" type="button" disabled={busy} onClick={() => buyItem(item.key)}>
              Buy
            </button>
          </section>
        ))}
      </div>
      <section className="profile-card upgrade-card">
        <p className="eyebrow">Economic Ladder · Recovery Pass</p>
        <h2>Lower everyday recovery costs</h2>
        <p>Cold Water: $18 → $14. Breakfast Plate: $42 → $34.</p>
        <button className="primary-button" type="button" disabled={busy} onClick={buyRecoveryPass}>
          Purchase · ${RECOVERY_PASS_COST}
        </button>
      </section>
      {message && <p className="form-error" role="status">{message}</p>}
    </div>
  );
}
