import { redirect } from "next/navigation";
import { findCar } from "@/server/catalog/cars";
import { getCharacter } from "@/server/db/characters";
import { stealChance } from "@/server/engine/car-math";
import { getChopSummary } from "@/server/engine/chop-status";
import { getCrib } from "@/server/engine/crib";
import { garageSize } from "@/server/engine/crib-math";
import { getCars } from "@/server/engine/garage";
import { GameShell } from "@/components/game/GameShell";
import { GarageRoom } from "@/components/game/GarageRoom";

export default async function GaragePage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const id = String(character.id);
  const [cars, crib, chop] = await Promise.all([getCars(id), getCrib(id), getChopSummary(id)]);
  const active = cars.find((car) => car.isActive);
  const model = active ? findCar(active.modelKey) : undefined;

  return (
    <GameShell character={character}>
      <GarageRoom
        cars={cars}
        cash={Number(character.cash)}
        energy={Number(character.energy)}
        stealOdds={stealChance(Number(character.dexterity), Number(character.street_smarts), Number(character.heat))}
        garage={garageSize(crib.level)}
        rideLine={model ? `Riding: ${model.name}` : "No ride"}
        chop={chop.active}
      />
    </GameShell>
  );
}
