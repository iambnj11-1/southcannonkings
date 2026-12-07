import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getGearTiers } from "@/server/engine/gear";
import { ArmoryScreen } from "@/components/game/ArmoryScreen";
import { GameShell } from "@/components/game/GameShell";

export default async function ArmoryPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const id = String(character.id);
  const [tiers, bonuses] = await Promise.all([getGearTiers(id), getPlayerBonuses(id)]);

  return (
    <GameShell character={character}>
      <ArmoryScreen
        tiers={tiers}
        level={Number(character.level)}
        cash={Number(character.cash)}
        summary={`Atk +${bonuses.attack} · Def +${bonuses.defense}`}
      />
    </GameShell>
  );
}
