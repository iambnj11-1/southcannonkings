import { redirect } from "next/navigation";
import { RIVALS } from "@/server/catalog/fights";
import { getCharacter } from "@/server/db/characters";
import { fighterPower, fightWinChance } from "@/server/engine/fight-math";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { GameShell } from "@/components/game/GameShell";
import { SplashPage } from "@/components/game/SplashPage";
import { FightScreen } from "@/components/game/FightScreen";

export default async function FightPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  const bonuses = await getPlayerBonuses(String(character.id));
  const power = fighterPower(
    {
      strength: Number(character.strength),
      endurance: Number(character.endurance),
      level: Number(character.level),
    },
    bonuses,
  );
  const odds = Object.fromEntries(RIVALS.map((rival) => [rival.key, fightWinChance(power, rival.power)]));

  return (
    <GameShell character={character}>
      <SplashPage art="eastside">
        <FightScreen crewNote={bonuses.crewFightPower > 0 ? `Crew: +${bonuses.crewFightPower * 2}% win chance` : null} odds={odds} level={Number(character.level)} health={Number(character.health)} />
      </SplashPage>
    </GameShell>
  );
}
