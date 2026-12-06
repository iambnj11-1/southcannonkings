import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getGearTiers } from "@/server/engine/gear";
import { GameShell } from "@/components/game/GameShell";
import { GearScreen } from "@/components/game/GearScreen";

export default async function GearPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const tiers = await getGearTiers(String(character.id));
  return (
    <GameShell character={character}>
      <GearScreen tiers={tiers} level={Number(character.level)} cash={Number(character.cash)} />
    </GameShell>
  );
}
