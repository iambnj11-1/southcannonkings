import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getCars } from "@/server/engine/garage";
import { getGearTiers } from "@/server/engine/gear";
import { loadoutRows } from "@/server/engine/loadout-math";
import { GameShell } from "@/components/game/GameShell";
import { LoadoutScreen } from "@/components/game/LoadoutScreen";

export default async function LoadoutPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const id = String(character.id);
  const [tiers, cars, bonuses] = await Promise.all([getGearTiers(id), getCars(id), getPlayerBonuses(id)]);

  return (
    <GameShell character={character}>
      <LoadoutScreen
        view="loadout"
        rows={loadoutRows(tiers, cars.find((car) => car.isActive))}
        items={[]}
        summary={`Atk +${bonuses.attack} · Def +${bonuses.defense} · Jobs +${bonuses.jobSuccess}%`}
      />
    </GameShell>
  );
}
