import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { ChopShopPanel } from "@/components/game/ChopShopPanel";

export default async function ChopShopPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <ChopShopPanel />
    </GameShell>
  );
}
