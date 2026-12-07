import Link from "next/link";
import type { LoadoutRow } from "@/server/engine/loadout-math";

/**
 * Your character: what you carry (gear and ride), your loose items and your stats, on one page.
 * Buying and upgrading happens at the Armory; the Garage holds your cars.
 */
export function LoadoutScreen({
  name,
  origin,
  level,
  summary,
  rows,
  items,
  stats,
  points,
}: {
  name: string;
  origin: string;
  level: number;
  summary: string;
  rows: LoadoutRow[];
  items: { key: string; name: string; quantity: number }[];
  stats: { label: string; value: number }[];
  /** Skill points you have not spent yet. */
  points: number;
}) {
  return (
    <div className="screen">
      <div className="screen-title">
        <h1>{name}</h1>
        <p className="eyebrow">{origin} · Lv {level}</p>
      </div>
      <p className="screen-note">{summary}</p>

      <p className="eyebrow">Loadout</p>
      {rows.map((row) => (
        <article className="row-card" key={row.key}>
          <div>
            <p className="eyebrow">{row.label}</p>
            <h3>{row.name ?? "Empty"}</h3>
            <div className="chips"><span>{row.detail}</span></div>
          </div>
          {row.key === "ride" ? (
            <Link className="btn-link" href="/garage">Garage</Link>
          ) : (
            <Link className="btn-link" href="/workshop/armory">Armory</Link>
          )}
        </article>
      ))}

      <p className="eyebrow">Items</p>
      {items.length === 0 ? (
        <p className="screen-note">Nothing in your pockets yet. Parts drop from some jobs and Chop Shop runs.</p>
      ) : (
        items.map((item) => (
          <article className="row-card" key={item.key}>
            <div><h3>{item.name}</h3></div>
            <span className="count">x{item.quantity}</span>
          </article>
        ))
      )}

      <p className="eyebrow">Stats</p>
      <div className="attr-grid">
        {stats.map((stat) => (
          <div className="attr" key={stat.label}>
            <div className="attr-text">
              <small>{stat.label}</small>
              <strong>{stat.value}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="card-row">
        <Link className={points > 0 ? "btn-link solid" : "btn-link"} href="/character?view=skills">
          {points > 0 ? `Spend ${points} skill point${points === 1 ? "" : "s"}` : "Skills"}
        </Link>
        <Link className="btn-link" href="/character?view=profile">Profile and ledger</Link>
      </div>
    </div>
  );
}
