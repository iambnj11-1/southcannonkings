import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { SafeHouse } from "@/components/game/SafeHouse";

export default async function SafeHousePage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <SafeHouse
        energy={Number(character.energy)}
        maxEnergy={Number(character.max_energy)}
        lastRestedAt={character.last_rested_at ? Number(character.last_rested_at) : null}
      />
    </GameShell>
  );
}
