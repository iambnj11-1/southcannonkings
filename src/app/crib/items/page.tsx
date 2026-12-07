import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getItems } from "@/server/engine/items";
import { GameShell } from "@/components/game/GameShell";
import { LoadoutScreen } from "@/components/game/LoadoutScreen";

export default async function ItemsPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const items = await getItems(String(character.id));

  return (
    <GameShell character={character}>
      <LoadoutScreen view="items" rows={[]} items={items} summary="" />
    </GameShell>
  );
}
