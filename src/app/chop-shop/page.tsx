import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { SplashPage } from "@/components/game/SplashPage";
import { JobsScreen } from "@/components/game/JobsScreen";

export default async function ChopShopPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <SplashPage art="chop">
        <JobsScreen view="chop" jobOdds={{}} level={Number(character.level)} />
      </SplashPage>
    </GameShell>
  );
}
