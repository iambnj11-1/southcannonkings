import { redirect } from "next/navigation";
import { RIVALS } from "@/server/catalog/fights";
import { getCharacter } from "@/server/db/characters";
import { fighterPower, fightWinChance } from "@/server/engine/fight-math";
import { getGearTiers } from "@/server/engine/gear";
import { gearBonuses } from "@/server/engine/gear-math";
import { GameShell } from "@/components/game/GameShell";
import { FightScreen } from "@/components/game/FightScreen";

export default async function FightPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  const power = fighterPower(
    {
      strength: Number(character.strength),
      endurance: Number(character.endurance),
      level: Number(character.level),
    },
    gearBonuses(await getGearTiers(String(character.id))),
  );
  const odds = Object.fromEntries(RIVALS.map((rival) => [rival.key, fightWinChance(power, rival.power)]));

  return (
    <GameShell character={character}>
      <FightScreen odds={odds} level={Number(character.level)} health={Number(character.health)} />
    </GameShell>
  );
}
