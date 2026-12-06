import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getOwnedProperties } from "@/server/engine/turf";
import { getCrib } from "@/server/engine/crib";
import { GameShell } from "@/components/game/GameShell";
import { TurfScreen } from "@/components/game/TurfScreen";

export default async function TurfPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  const [owned, crib] = await Promise.all([getOwnedProperties(String(character.id)), getCrib(String(character.id))]);
  return (
    <GameShell character={character}>
      <TurfScreen
        owned={owned}
        level={Number(character.level)}
        cash={Number(character.cash)}
        bank={Number(character.bank_cash ?? 0)}
        crib={crib}
        syncedAt={Number(character.last_synced_at)}
      />
    </GameShell>
  );
}
