import { redirect } from "next/navigation";
import { findCar } from "@/server/catalog/cars";
import { getCharacter } from "@/server/db/characters";
import { getCars } from "@/server/engine/garage";
import { getCrew } from "@/server/engine/crew";
import { getCrib } from "@/server/engine/crib";
import { hubDay, incomePerHour, raidClock, roomStatus } from "@/server/engine/hub-math";
import { summarizeReports } from "@/server/engine/raid-report";
import { getUnseenReports } from "@/server/engine/raids";
import { getOwnedProperties } from "@/server/engine/turf";
import { GameShell } from "@/components/game/GameShell";
import { HomeScreen } from "@/components/game/HomeScreen";
import { MissionControl } from "@/components/game/MissionControl";

export default async function CityPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  const id = String(character.id);
  const [reports, crib, crew, cars, owned] = await Promise.all([
    getUnseenReports(id),
    getCrib(id),
    getCrew(id),
    getCars(id),
    getOwnedProperties(id),
  ]);
  const now = Date.now();
  const summary = summarizeReports(reports);
  const active = cars.find((car) => car.isActive);

  return (
    <GameShell character={character}>
      <div className="home-hub">
        <MissionControl
          day={hubDay(Number(character.created_at), now)}
          perHour={incomePerHour(owned)}
          heat={Number(character.heat ?? 0)}
          status={roomStatus({
            cribLevel: crib.level,
            security: crib.security,
            crew,
            ride: active ? (findCar(active.modelKey)?.name ?? null) : null,
            now,
          })}
          raid={raidClock({ level: Number(character.level), lastCheckAt: Number(character.last_raid_check_at ?? 0), now })}
          reports={reports.length > 0 ? { count: summary.count, lost: summary.lost } : null}
        />
        <HomeScreen character={character} />
      </div>
    </GameShell>
  );
}
