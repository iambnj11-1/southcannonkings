import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getMemorial } from "@/server/engine/lifecycle";
import { GameShell } from "@/components/game/GameShell";
import { MemorialScreen } from "@/components/game/MemorialScreen";
import { SplashPage } from "@/components/game/SplashPage";

export default async function MemorialPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <SplashPage art="memorial">
        <MemorialScreen entries={await getMemorial(String(character.user_id))} />
      </SplashPage>
    </GameShell>
  );
}
