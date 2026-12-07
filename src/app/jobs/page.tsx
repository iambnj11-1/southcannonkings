import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getStreetJobOdds } from "@/server/engine/job-odds";
import { GameShell } from "@/components/game/GameShell";
import { SplashPage } from "@/components/game/SplashPage";
import { JobsScreen } from "@/components/game/JobsScreen";

export default async function JobsPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const bonuses = await getPlayerBonuses(String(character.id));
  return (
    <GameShell character={character}>
      <SplashPage art="hq">
        <JobsScreen crewNote={bonuses.crewHeatCut > 0 ? `Crew: -${bonuses.crewHeatCut} Heat per street job` : null} jobOdds={await getStreetJobOdds(character)} level={Number(character.level)} />
      </SplashPage>
    </GameShell>
  );
}
