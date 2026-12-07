import { ResearchPanel } from "@/components/game/ResearchPanel";
import type { Archives } from "@/server/engine/archives";
import type { ResearchRow } from "@/server/engine/research-math";

/**
 * The Lab. `view` picks between Research (timed projects that give permanent bonuses) and the Research archives
 * (everything your Level has unlocked so far).
 */
export function LabScreen({ view, archives, rows, level, cash }: { view: "research" | "archives"; archives: Archives; rows: ResearchRow[]; level: number; cash: number }) {
  if (view === "research") return <ResearchPanel rows={rows} level={level} cash={cash} />;
  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Research archives</h1>
        <p className="eyebrow">{archives.unlocked} of {archives.total} unlocked</p>
      </div>
      {archives.sections.map((section) => (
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
      ))}
    </div>
  );
}
