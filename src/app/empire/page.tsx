import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";

export default async function EmpirePage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <div className="detail-page">
        <header className="detail-header">
          <div>
            <p className="eyebrow">South Cannon · Empire</p>
            <h1>Empire</h1>
          </div>
        </header>
        <section className="safe-house-card locked">
          <p className="eyebrow">Milestone 3</p>
          <h2>Properties are not open yet</h2>
          <p>Build the first playable loop before investing in the empire.</p>
        </section>
      </div>
    </GameShell>
  );
}
