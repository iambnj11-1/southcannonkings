import { redirect } from "next/navigation";
import { findCar } from "@/server/catalog/cars";
import { getCharacter } from "@/server/db/characters";
import { getChopSummary } from "@/server/engine/chop-status";
import { getCars } from "@/server/engine/garage";
import { getCrib } from "@/server/engine/crib";
import { hubDay, incomePerHour, nextObjective, raidClock, roomStatus } from "@/server/engine/hub-math";
import { summarizeReports } from "@/server/engine/raid-report";
import { getUnseenReports } from "@/server/engine/raids";
import { getOwnedProperties } from "@/server/engine/turf";
import { GameShell } from "@/components/game/GameShell";
import { HqScreen } from "@/components/game/HqScreen";

export default async function CityPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  const id = String(character.id);
  const [reports, crib, cars, owned, chop] = await Promise.all([
    getUnseenReports(id),
    getCrib(id),
    getCars(id),
    getOwnedProperties(id),
    getChopSummary(id),
  ]);
  const now = Date.now();
  const summary = summarizeReports(reports);
  const active = cars.find((car) => car.isActive);

  return (
    <GameShell character={character}>
      <HqScreen
        day={hubDay(Number(character.created_at), now)}
        perHour={incomePerHour(owned)}
        status={roomStatus({
          cribLevel: crib.level,
          level: Number(character.level),
          security: crib.security,
          crew: [],
          ride: active ? (findCar(active.modelKey)?.name ?? null) : null,
          now,
        })}
        raid={raidClock({ level: Number(character.level), lastCheckAt: Number(character.last_raid_check_at ?? 0), now })}
        reports={reports.length > 0 ? { count: summary.count, lost: summary.lost } : null}
        chop={chop.active}
        lastRestedAt={character.last_rested_at ? Number(character.last_rested_at) : null}
        objective={nextObjective({ cash: Number(character.cash ?? 0), securityLevel: chop.securityLevel, busy: chop.active !== null })}
      />
    </GameShell>
  );
}
