import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { buildArchives } from "@/server/engine/archives";
import { GameShell } from "@/components/game/GameShell";
import { LabScreen } from "@/components/game/LabScreen";

export default async function LabArchivesPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  return (
    <GameShell character={character}>
      <LabScreen view="archives" archives={buildArchives(Number(character.level))} />
    </GameShell>
  );
}
