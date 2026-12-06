import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { syncPassiveIncome } from "@/server/engine/passive-sync";
import { GameShell } from "@/components/game/GameShell";
import { CityDashboard } from "@/components/game/CityDashboard";

export default async function CityPage() {
  let character = await getCharacter();
  if (!character) redirect("/create");

  await syncPassiveIncome(String(character.id));
  character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <CityDashboard character={character} />
    </GameShell>
  );
}
