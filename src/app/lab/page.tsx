import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { buildArchives } from "@/server/engine/archives";
import { getResearch } from "@/server/engine/research";
import { GameShell } from "@/components/game/GameShell";
import { LabScreen } from "@/components/game/LabScreen";
import { SplashPage } from "@/components/game/SplashPage";

export default async function LabPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const level = Number(character.level);

  return (
    <GameShell character={character}>
      <SplashPage art="lab">
        <LabScreen view="research" archives={buildArchives(level)} rows={await getResearch(String(character.id))} level={level} cash={Number(character.cash)} />
      </SplashPage>
    </GameShell>
  );
}
