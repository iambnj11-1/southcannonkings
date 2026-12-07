"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CRIB_LEVELS, DEPOSIT_FEE_RATE, findCribLevel, findSecurityLevel } from "@/server/catalog/crib";
import type { CribState } from "@/server/engine/crib-math";

export function CribPanel({
  crib,
  cash,
  bank,
  level,
  show,
  only,
}: {
  crib: CribState;
  cash: number;
  bank: number;
  level: number;
  show: (text: string) => void;
  /** Show just one part: the bank, the home upgrade or the security upgrade. Leave out for all three. */
  only?: "bank" | "home" | "security";
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const home = findCribLevel(crib.level) ?? CRIB_LEVELS[0];
  const nextHome = findCribLevel(crib.level + 1);
  const security = findSecurityLevel(crib.security);
  const nextSecurity = findSecurityLevel(crib.security + 1);
  const parsed = Number(amount);

  async function act(body: Record<string, unknown>, success: (result: Record<string, any>) => string) {
    setBusy(true);
    const response = await fetch("/api/crib", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    show(result.ok ? success(result) : result.reason);
    setBusy(false);
    if (result.ok) {
      setAmount("");
      router.refresh();
    }
  }

  return (
    <>
      {(!only || only === "bank") && (
      <article className="card accent">
        <div className="card-row">
          <div>
            <p className="eyebrow">On hand</p>
            <h2>${cash.toLocaleString()}</h2>
          </div>
          <div className="right">
            <p className="eyebrow">Bank</p>
            <h2>${bank.toLocaleString()}</h2>
          </div>
        </div>
        <div className="bank-row">
          <input
            className="amount"
            inputMode="numeric"
            placeholder="Amount"
            aria-label="Amount"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^0-9]/g, ""))}
          />
          <button
            className="primary-button compact"
            type="button"
            disabled={busy || !parsed}
            onClick={() => act({ action: "deposit", amount: parsed }, (result) => `Banked $${result.credited.toLocaleString()} (fee $${result.fee}).`)}
          >
            Deposit
          </button>
          <button
            className="secondary-button compact"
            type="button"
            disabled={busy || !parsed}
            onClick={() => act({ action: "withdraw", amount: parsed }, (result) => `Withdrew $${result.amount.toLocaleString()}.`)}
          >
            Withdraw
          </button>
        </div>
        <p>Deposit fee {Math.round(DEPOSIT_FEE_RATE * 100)}%. Withdrawing is free.</p>
      </article>
      )}

      {(!only || only === "home") && (
      <article className="row-card">
        <div>
          <h3>{home.name}</h3>
          <div className="chips">
            <span><b>{home.garage}</b> garage</span>
            <span><b>{home.crewSlots}</b> crew</span>
            {nextHome && <span>Next: {nextHome.garage} / {nextHome.crewSlots}</span>}
          </div>
        </div>
        <button
          className={nextHome && level >= nextHome.minLevel ? "primary-button compact" : "secondary-button compact"}
          type="button"
          disabled={busy || !nextHome || level < nextHome.minLevel || cash < nextHome.price}
          onClick={() => act({ action: "home" }, (result) => `Moved up: ${result.name}.`)}
        >
          {!nextHome ? "Maxed" : level < nextHome.minLevel ? `Lv ${nextHome.minLevel}` : `$${nextHome.price.toLocaleString()}`}
        </button>
      </article>
      )}

      {(!only || only === "security") && (
      <article className="row-card">
        <div>
          <h3>{security ? security.name : "No security"}</h3>
          <div className="chips">
            <span><b>+{security?.defense ?? 0}</b> Defense</span>
            {nextSecurity && <span>Next: {nextSecurity.name} +{nextSecurity.defense}</span>}
          </div>
        </div>
        <button
          className={nextSecurity && level >= nextSecurity.minLevel ? "primary-button compact" : "secondary-button compact"}
          type="button"
          disabled={busy || !nextSecurity || level < nextSecurity.minLevel || cash < nextSecurity.price}
          onClick={() => act({ action: "security" }, (result) => `Installed: ${result.name}.`)}
        >
          {!nextSecurity ? "Maxed" : level < nextSecurity.minLevel ? `Lv ${nextSecurity.minLevel}` : `$${nextSecurity.price.toLocaleString()}`}
        </button>
      </article>
      )}
      {(!only || only === "security") && <p className="screen-note">Raids are coming. Security adds to your Defense.</p>}
    </>
  );
}
