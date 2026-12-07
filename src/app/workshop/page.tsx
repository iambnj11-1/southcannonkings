import { redirect } from "next/navigation";
import { findCar } from "@/server/catalog/cars";
import { getCharacter } from "@/server/db/characters";
import { getChopSummary } from "@/server/engine/chop-status";
import { getCars } from "@/server/engine/garage";
import { getCrib } from "@/server/engine/crib";
import { incomePerHour, roomStatus } from "@/server/engine/hub-math";
import { getOwnedProperties } from "@/server/engine/turf";
import { GameShell } from "@/components/game/GameShell";
import { WorkshopGrid } from "@/components/game/WorkshopGrid";

export default async function WorkshopPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  const id = String(character.id);
  const [crib, cars, owned, chop] = await Promise.all([getCrib(id), getCars(id), getOwnedProperties(id), getChopSummary(id)]);
  const active = cars.find((car) => car.isActive);

  return (
    <GameShell character={character}>
      <div className="home-hub">
        <WorkshopGrid
          perHour={incomePerHour(owned)}
          heat={Number(character.heat ?? 0)}
          skillPoints={Number(character.unspent_skill_points ?? 0)}
          status={roomStatus({
            cribLevel: crib.level,
            level: Number(character.level),
            security: crib.security,
            crew: [],
            ride: active ? (findCar(active.modelKey)?.name ?? null) : null,
            now: Date.now(),
          })}
          chop={chop.active}
          lastRestedAt={character.last_rested_at ? Number(character.last_rested_at) : null}
        />
      </div>
    </GameShell>
  );
}
