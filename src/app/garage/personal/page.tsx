import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { stealChance } from "@/server/engine/car-math";
import { getCrib } from "@/server/engine/crib";
import { garageSize } from "@/server/engine/crib-math";
import { getCars } from "@/server/engine/garage";
import { GameShell } from "@/components/game/GameShell";
import { PersonalGarage } from "@/components/game/PersonalGarage";

export default async function PersonalGaragePage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const id = String(character.id);
  const [cars, crib] = await Promise.all([getCars(id), getCrib(id)]);

  return (
    <GameShell character={character}>
      <PersonalGarage
        cars={cars}
        cash={Number(character.cash)}
        energy={Number(character.energy)}
        stealOdds={stealChance(Number(character.dexterity), Number(character.street_smarts), Number(character.heat))}
        garage={garageSize(crib.level)}
      />
    </GameShell>
  );
}
