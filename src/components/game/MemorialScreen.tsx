import type { MemorialEntry } from "@/server/engine/lifecycle";

/** The Memorial: everyone who fell, you included. */
export function MemorialScreen({ entries }: { entries: MemorialEntry[] }) {
  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Memorial</h1>
        <p className="eyebrow">{entries.length} lost</p>
      </div>
      {entries.length === 0 ? (
        <article className="card">
          <p className="eyebrow">Nobody yet</p>
          <h2>No one has fallen</h2>
          <p>Hurt crew who take a second hit in a raid do not survive it. Keep them healed.</p>
        </article>
      ) : (
        entries.map((entry) => (
          <article className="card" key={entry.id}>
            <div className="card-row">
              <div>
                <p className="eyebrow">{entry.kind === "player" ? "You" : entry.role === "muscle" ? "OG · Muscle" : "OG · Lookout"}</p>
                <h3>{entry.name}</h3>
              </div>
              <small>{new Date(entry.diedAt).toLocaleDateString()}</small>
            </div>
            <p>{entry.cause}{entry.level ? ` Level ${entry.level}.` : ""}</p>
          </article>
        ))
      )}
    </div>
  );
}
