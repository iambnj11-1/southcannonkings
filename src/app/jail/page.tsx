import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { JailScreen } from "@/components/game/JailScreen";
import { SplashPage } from "@/components/game/SplashPage";

export default async function JailPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const jailed = character.status === "jail" && character.status_until;
  return (
    <GameShell character={character}>
      <SplashPage art="jail">
        <JailScreen until={jailed ? Number(character.status_until) : 0} level={Number(character.level)} cash={Number(character.cash)} arrests={Number(character.arrest_count ?? 0)} />
      </SplashPage>
    </GameShell>
  );
}
