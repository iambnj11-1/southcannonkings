import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { HomeScreen } from "@/components/game/HomeScreen";

export default async function CityPage() {
  let character = await getCharacter();
  if (!character) redirect("/create");

  character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <HomeScreen character={character} />
    </GameShell>
  );
}
