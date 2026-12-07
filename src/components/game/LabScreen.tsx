import Link from "next/link";
import type { Archives } from "@/server/engine/archives";

/**
 * The Lab. `view` picks between Research (projects to learn new things, coming soon) and the Research
 * archives (everything you have unlocked so far).
 */
export function LabScreen({ view, archives }: { view: "research" | "archives"; archives: Archives }) {
  return (
    <div className="screen">
      <div className="screen-title">
        <h1>{view === "research" ? "Research" : "Research archives"}</h1>
        <p className="eyebrow">{view === "research" ? "The Lab" : `${archives.unlocked} of ${archives.total} unlocked`}</p>
      </div>

      {view === "research" ? (
        <>
          <article className="card accent">
            <p className="eyebrow">No project running</p>
            <h2>Research is coming</h2>
            <p>
              The Lab will run timed projects that teach your crew new things: a Grow Lab, modified weapons and ammo, and new car
              parts. Each one will unlock something you can build or buy.
            </p>
          </article>
          <div className="card-row">
            <Link className="btn-link solid" href="/lab/archives">Research archives</Link>
            <Link className="btn-link" href="/workshop">Build facilities</Link>
          </div>
        </>
      ) : (
        archives.sections.map((section) => (
          <article className="card" key={section.key}>
            <p className="eyebrow">{section.title}</p>
            <div className="chips">
              {section.entries.map((item) => (
                <span key={item.name} className={item.unlocked ? "good" : undefined}>
                  <b>{item.name}</b> {item.unlocked ? "unlocked" : `Lv ${item.minLevel}`}
                </span>
              ))}
            </div>
          </article>
        ))
      )}
    </div>
  );
}
