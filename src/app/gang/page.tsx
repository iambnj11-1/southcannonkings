import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getCrib } from "@/server/engine/crib";
import { getCrew } from "@/server/engine/crew";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { buildRiskSummary } from "@/server/engine/crib-math";
import { getUnseenReports } from "@/server/engine/raids";
import { GameShell } from "@/components/game/GameShell";
import { SplashPage } from "@/components/game/SplashPage";
import { GangScreen } from "@/components/game/GangScreen";

export default async function GangPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  const id = String(character.id);
  const [crib, crew, bonuses, reports] = await Promise.all([getCrib(id), getCrew(id), getPlayerBonuses(id), getUnseenReports(id)]);
  const cash = Number(character.cash);
  const level = Number(character.level);

  return (
    <GameShell character={character}>
      <SplashPage art="gang">
        <GangScreen
          crew={crew}
          risk={buildRiskSummary({ level, heat: Number(character.heat ?? 0), cash, crib, crew, armor: bonuses.defense, now: Date.now() })}
          reports={reports}
          level={level}
          cash={cash}
        />
      </SplashPage>
    </GameShell>
  );
}
