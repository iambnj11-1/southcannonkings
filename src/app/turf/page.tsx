import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getOwnedProperties } from "@/server/engine/turf";
import { GameShell } from "@/components/game/GameShell";
import { TurfScreen } from "@/components/game/TurfScreen";

export default async function TurfPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const owned = await getOwnedProperties(String(character.id));
  return (
    <GameShell character={character}>
      <TurfScreen
        owned={owned}
        level={Number(character.level)}
        cash={Number(character.cash)}
        syncedAt={Number(character.last_synced_at)}
      />
    </GameShell>
  );
}
