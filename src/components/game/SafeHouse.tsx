"use client";

import Link from "next/link";
import { RestPanel } from "@/components/game/RestPanel";
import { useToast } from "@/components/shared/useToast";

export function SafeHouse({
  energy,
  maxEnergy,
  lastRestedAt,
}: {
  energy: number;
  maxEnergy: number;
  lastRestedAt: number | null;
}) {
  const { toast, show } = useToast();

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Safe House</h1>
        <p className="eyebrow">Energy {energy} / {maxEnergy}</p>
      </div>

      <RestPanel lastRestedAt={lastRestedAt} show={show} />

      <article className="row-card">
        <div>
          <h3>Cannon Corner</h3>
          <div className="chips">
            <span>Food and supplies, no cooldown</span>
          </div>
        </div>
        <Link className="btn-link" href="/cannon-corner">Open</Link>
      </article>

      {lastRestedAt ? <p className="screen-note">Last recovery {new Date(lastRestedAt).toLocaleTimeString()}</p> : null}
      {toast}
    </div>
  );
}
