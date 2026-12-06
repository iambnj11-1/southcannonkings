import marcusKing from "@/assets/characters/marcus-king.webp";

export interface PlayerHeroProps {
  level: number;
  cash: number;
  heat: number;
  reputation: number;
  objective?: string;
  variant?: "city" | "character" | "header";
}

export function PlayerHero({
  level,
  cash,
  heat,
  reputation,
  objective,
  variant = "character",
}: PlayerHeroProps) {
  return (
    <section className={`player-hero ${variant}`} aria-label="Marcus King player summary">
      <div className="player-hero-image">
        <img src={marcusKing.src} alt="Marcus King, founder of South Cannon Kings" />
      </div>
      <div className="player-hero-copy">
        <p className="eyebrow">Founder · South Cannon Kings</p>
        <h2>Marcus King</h2>
        <dl className="player-hero-stats">
          <div><dt>Level</dt><dd>{level}</dd></div>
          <div><dt>Cash</dt><dd>${cash.toLocaleString()}</dd></div>
          <div><dt>Heat</dt><dd>{heat}%</dd></div>
          <div><dt>Reputation</dt><dd>{reputation}</dd></div>
        </dl>
        {objective && (
          <div className="player-current-objective">
            <span>Current Objective</span>
            <strong>{objective}</strong>
          </div>
        )}
      </div>
    </section>
  );
}
