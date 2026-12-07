import Link from "next/link";
import type { LoadoutRow } from "@/server/engine/loadout-math";

/** What you have on hand. `view` picks the loadout (gear and ride) or the loose items. */
export function LoadoutScreen({
  view,
  rows,
  items,
  summary,
}: {
  view: "loadout" | "items";
  rows: LoadoutRow[];
  items: { key: string; name: string; quantity: number }[];
  summary: string;
}) {
  return (
    <div className="screen">
      <div className="screen-title">
        <h1>{view === "loadout" ? "Loadout" : "Items"}</h1>
        <p className="eyebrow">{view === "loadout" ? summary : "On hand"}</p>
      </div>

      {view === "loadout" ? (
        <>
          {rows.map((row) => (
            <article className="row-card" key={row.key}>
              <div>
                <p className="eyebrow">{row.label}</p>
                <h3>{row.name ?? "Empty"}</h3>
                <div className="chips"><span>{row.detail}</span></div>
              </div>
              {row.key === "ride" ? (
                <Link className="btn-link" href="/garage/personal">Garage</Link>
              ) : (
                <Link className="btn-link" href="/workshop/armory">Armory</Link>
              )}
            </article>
          ))}
        </>
      ) : items.length === 0 ? (
        <p className="screen-note">Nothing in your pockets yet. Parts drop from some jobs and Chop Shop runs.</p>
      ) : (
        items.map((item) => (
          <article className="row-card" key={item.key}>
            <div><h3>{item.name}</h3></div>
            <span className="count">x{item.quantity}</span>
          </article>
        ))
      )}
    </div>
  );
}
