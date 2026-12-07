import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { buildArchives } from "@/server/engine/archives";
import { GameShell } from "@/components/game/GameShell";
import { LabScreen } from "@/components/game/LabScreen";
import { SplashPage } from "@/components/game/SplashPage";

export default async function LabArchivesPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const level = Number(character.level);

  return (
    <GameShell character={character}>
      <SplashPage art="lab">
        <LabScreen view="archives" archives={buildArchives(level)} rows={[]} level={level} cash={Number(character.cash)} />
      </SplashPage>
    </GameShell>
  );
}
