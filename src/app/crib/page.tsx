import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getCrib } from "@/server/engine/crib";
import { getCrew } from "@/server/engine/crew";
import { buildRiskSummary } from "@/server/engine/crib-math";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { incomePerHour, raidClock } from "@/server/engine/hub-math";
import { getUnseenReports } from "@/server/engine/raids";
import { getOwnedProperties } from "@/server/engine/turf";
import { CribRoom } from "@/components/game/CribRoom";
import { GameShell } from "@/components/game/GameShell";

export default async function CribPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  const id = String(character.id);
  const [crib, crew, bonuses, reports, owned] = await Promise.all([
    getCrib(id),
    getCrew(id),
    getPlayerBonuses(id),
    getUnseenReports(id),
    getOwnedProperties(id),
  ]);
  const now = Date.now();
  const cash = Number(character.cash);
  const level = Number(character.level);

  return (
    <GameShell character={character}>
      <CribRoom
        level={level}
        cash={cash}
        bank={Number(character.bank_cash ?? 0)}
        crib={crib}
        risk={buildRiskSummary({ level, heat: Number(character.heat ?? 0), cash, crib, crew, armor: bonuses.defense, now })}
        raid={raidClock({ level, lastCheckAt: Number(character.last_raid_check_at ?? 0), now })}
        reports={reports}
        lastRestedAt={character.last_rested_at ? Number(character.last_rested_at) : null}
        perHour={incomePerHour(owned)}
      />
    </GameShell>
  );
}
