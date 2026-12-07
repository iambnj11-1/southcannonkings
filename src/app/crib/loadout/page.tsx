import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getCars } from "@/server/engine/garage";
import { getGearTiers } from "@/server/engine/gear";
import { getItems } from "@/server/engine/items";
import { characterStats, loadoutRows } from "@/server/engine/loadout-math";
import { GameShell } from "@/components/game/GameShell";
import { LoadoutScreen } from "@/components/game/LoadoutScreen";
import { SplashPage } from "@/components/game/SplashPage";

export default async function LoadoutPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const id = String(character.id);
  const [tiers, cars, bonuses, items] = await Promise.all([getGearTiers(id), getCars(id), getPlayerBonuses(id), getItems(id)]);

  return (
    <GameShell character={character}>
      <SplashPage art="character">
        <LoadoutScreen
          name={String(character.name)}
          origin={String(character.origin_archetype ?? "")}
          level={Number(character.level)}
          summary={`Atk +${bonuses.attack} · Def +${bonuses.defense} · Jobs +${bonuses.jobSuccess}%`}
          rows={loadoutRows(tiers, cars.find((car) => car.isActive))}
          items={items}
          stats={characterStats(character)}
          points={Number(character.unspent_skill_points ?? 0)}
        />
      </SplashPage>
    </GameShell>
  );
}
