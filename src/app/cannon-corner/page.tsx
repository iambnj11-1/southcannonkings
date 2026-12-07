import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { CannonCornerPanel } from "@/components/game/CannonCornerPanel";

export default async function CannonCornerPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <CannonCornerPanel health={Number(character.health)} maxHealth={Number(character.max_health)} level={Number(character.level)} />
    </GameShell>
  );
}
