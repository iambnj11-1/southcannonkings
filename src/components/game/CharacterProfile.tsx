"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PlayerHero } from "@/components/game/PlayerHero";

interface ActivityLog {
  id: string;
  category: string;
  summary: string;
  cash_delta: number;
  xp_delta: number;
  created_at: number;
}

export function CharacterProfile({ character }: { character: Record<string, unknown> }) {
  const router = useRouter();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [allocating, setAllocating] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/activity")
      .then((response) => response.json())
      .then((result) => setLogs(result.logs ?? []))
      .catch(() => setLogs([]));
  }, []);

  async function allocate(attribute: string) {
    setAllocating(true);
    setMessage("");
    const response = await fetch("/api/character/allocate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attribute }),
    });
    const result = await response.json();
    setMessage(result.ok ? "Skill point allocated." : result.reason);
    setAllocating(false);
    if (result.ok) router.refresh();
  }

  const attributes = [
    ["Strength", character.strength],
    ["Dexterity", character.dexterity],
    ["Endurance", character.endurance],
    ["Intelligence", character.intelligence],
    ["Charisma", character.charisma],
    ["Street Smarts", character.street_smarts],
  ] as const;

  return (
    <div className="detail-page">
      <header className="detail-header">
        <div>
          <p className="eyebrow">Character</p>
          <h1>{String(character.name)}</h1>
        </div>
        <div className="energy-meter">
          <span>Archetype</span>
          <strong>{String(character.origin_archetype)}</strong>
        </div>
      </header>
      <div className="profile-hero">
        <PlayerHero
          variant="character"
          level={Number(character.level ?? 1)}
          cash={Number(character.cash ?? 0)}
          heat={Number(character.heat ?? 0)}
          reputation={Number(character.reputation ?? 0)}
        />
        <div className="profile-intro">
          <p className="eyebrow">South Cannon</p>
          <h2>Build the name. Keep the standing.</h2>
          <p>Attributes grow through activity. Reputation moves only through the city's major decisions and progression.</p>
        </div>
      </div>
      <div className="profile-grid">
        <section className="profile-card attributes">
          <p className="eyebrow">Core attributes</p>
          {attributes.map(([label, value]) => (
            <div className="attribute-row" key={label}>
              <span>{label}</span>
              <strong>{Number(value)}</strong>
              <div className="attribute-track"><span style={{ width: `${Math.min(100, Number(value) * 10)}%` }} /></div>
            </div>
          ))}
        </section>
        <section className="profile-card standing">
          <p className="eyebrow">Standing</p>
          <dl>
            <div><dt>Level</dt><dd>{String(character.level)}</dd></div>
            <div><dt>XP</dt><dd>{String(character.xp)}</dd></div>
            <div><dt>Reputation</dt><dd>{String(character.reputation)}</dd></div>
            <div><dt>Heat</dt><dd>{String(character.heat)}</dd></div>
            <div><dt>Status</dt><dd>{String(character.status)}</dd></div>
            {(typeof character.status_until === "number" || typeof character.status_until === "string") && character.status_until !== 0 && (
              <div><dt>Release</dt><dd>{new Date(Number(character.status_until)).toLocaleTimeString()}</dd></div>
            )}
          </dl>
        </section>
      </div>
      {Number(character.unspent_skill_points) > 0 && (
        <section className="profile-card allocation-card">
          <p className="eyebrow">Skill point available</p>
          <div className="allocation-actions">
            {["strength", "dexterity", "endurance", "intelligence", "charisma", "street_smarts"].map((attribute) => (
              <button
                className="secondary-button"
                type="button"
                key={attribute}
                disabled={allocating}
                onClick={() => allocate(attribute)}
              >
                {attribute.replace("_", " ")}
              </button>
            ))}
          </div>
          {message && <p className="form-error" role="status">{message}</p>}
        </section>
      )}
      <section className="profile-card activity-log" aria-labelledby="activity-log-heading">
        <p className="eyebrow">Ledger</p>
        <h2 id="activity-log-heading">Recent activity</h2>
        {logs.length === 0 ? (
          <p className="last-rest">No activity recorded yet.</p>
        ) : (
          <ul>
            {logs.map((log) => (
              <li key={log.id}>
                <span>{log.category}</span>
                <strong>{log.summary}</strong>
                <small>
                  {log.cash_delta !== 0 && `${log.cash_delta > 0 ? "+" : ""}$${log.cash_delta}`}
                  {log.cash_delta !== 0 && log.xp_delta !== 0 && " · "}
                  {log.xp_delta !== 0 && `+${log.xp_delta} XP`}
                </small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
