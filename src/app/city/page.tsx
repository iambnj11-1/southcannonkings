import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { syncPassiveIncome } from "@/server/engine/passive-sync";
import { GameShell } from "@/components/game/GameShell";
import { HomeScreen } from "@/components/game/HomeScreen";

export default async function CityPage() {
  let character = await getCharacter();
  if (!character) redirect("/create");

  await syncPassiveIncome(String(character.id));
  character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <HomeScreen character={character} />
    </GameShell>
  );
}
