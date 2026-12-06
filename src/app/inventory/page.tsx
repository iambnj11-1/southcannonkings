import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getGearTiers } from "@/server/engine/gear";
import { getCars } from "@/server/engine/garage";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getItems } from "@/server/engine/items";
import { stealChance } from "@/server/engine/car-math";
import { GameShell } from "@/components/game/GameShell";
import { InventoryScreen } from "@/components/game/InventoryScreen";

export default async function InventoryPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const id = String(character.id);
  const [tiers, cars, items, bonuses] = await Promise.all([getGearTiers(id), getCars(id), getItems(id), getPlayerBonuses(id)]);
  return (
    <GameShell character={character}>
      <InventoryScreen
        tiers={tiers}
        cars={cars}
        items={items}
        level={Number(character.level)}
        cash={Number(character.cash)}
        energy={Number(character.energy)}
        stealOdds={stealChance(Number(character.dexterity), Number(character.street_smarts), Number(character.heat))}
        summary={`Atk +${bonuses.attack} · Def +${bonuses.defense} · Jobs +${bonuses.jobSuccess}%`}
      />
    </GameShell>
  );
}
