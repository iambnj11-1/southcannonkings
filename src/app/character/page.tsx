import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { CharacterProfile } from "@/components/game/CharacterProfile";

export default async function CharacterPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <CharacterProfile character={character} />
    </GameShell>
  );
}
