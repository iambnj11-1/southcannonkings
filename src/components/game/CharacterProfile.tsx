"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/shared/useToast";

interface ActivityLog {
  id: string;
  category: string;
  summary: string;
  cash_delta: number;
  xp_delta: number;
  created_at: number;
}

const ATTRIBUTES = [
  ["strength", "Strength"],
  ["dexterity", "Dexterity"],
  ["endurance", "Endurance"],
  ["intelligence", "Intelligence"],
  ["charisma", "Charisma"],
  ["street_smarts", "Street Smarts"],
] as const;

export function CharacterProfile({ character }: { character: Record<string, unknown> }) {
  const router = useRouter();
  const [tab, setTab] = useState<"stats" | "ledger">("stats");
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [allocating, setAllocating] = useState(false);
  const { toast, show } = useToast();
  const points = Number(character.unspent_skill_points ?? 0);

  useEffect(() => {
    fetch("/api/activity")
      .then((response) => response.json())
      .then((result) => setLogs(result.logs ?? []))
      .catch(() => setLogs([]));
  }, []);

  async function allocate(attribute: string) {
    setAllocating(true);
    const response = await fetch("/api/character/allocate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attribute }),
    });
    const result = await response.json();
    show(result.ok ? "Skill point allocated." : result.reason);
    setAllocating(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>{String(character.name)}</h1>
        <p className="eyebrow">{String(character.origin_archetype)} · Lv {String(character.level)}</p>
      </div>

      <div className="seg" role="tablist" aria-label="Character">
        <button type="button" role="tab" aria-selected={tab === "stats"} onClick={() => setTab("stats")}>
          Stats{points > 0 ? ` (${points})` : ""}
        </button>
        <button type="button" role="tab" aria-selected={tab === "ledger"} onClick={() => setTab("ledger")}>
          Ledger
        </button>
      </div>

      {tab === "stats" ? (
        <>
          <div className="chips standing">
            <span><b>{String(character.xp)}</b> XP</span>
            <span><b>{String(character.reputation)}</b> Rep</span>
            <span className="heat"><b>{String(character.heat)}</b> Heat</span>
            <span>{String(character.status)}</span>
          </div>
          {points > 0 && <p className="screen-note">{points} skill point{points > 1 ? "s" : ""} to spend. Tap + on an attribute.</p>}
          <div className="attr-grid">
            {ATTRIBUTES.map(([key, label]) => {
              const value = Number(character[key]);
              return (
                <div className="attr" key={key}>
                  <div>
                    <div className="attr-text">
                      <small>{label}</small>
                      <strong>{value}</strong>
                    </div>
                    {points > 0 && (
                      <button type="button" className="attr-plus" disabled={allocating} onClick={() => allocate(key)} aria-label={`Add a point to ${label}`}>
                        +
                      </button>
                    )}
                  </div>
                  <div className="attribute-track"><span style={{ width: `${Math.min(100, value * 10)}%` }} /></div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="ledger">
          {logs.length === 0 ? (
            <p className="screen-note">No activity recorded yet.</p>
          ) : (
            <ul>
              {logs.slice(0, 8).map((log) => (
                <li key={log.id}>
                  <span>{log.summary}</span>
                  <small>
                    {log.cash_delta !== 0 && `${log.cash_delta > 0 ? "+" : "-"}$${Math.abs(log.cash_delta)}`}
                    {log.cash_delta !== 0 && log.xp_delta !== 0 && " · "}
                    {log.xp_delta !== 0 && `+${log.xp_delta} XP`}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {toast}
    </div>
  );
}
