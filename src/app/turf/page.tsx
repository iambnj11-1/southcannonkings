import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { ComingSoonScreen } from "@/components/game/ComingSoonScreen";

export default async function TurfPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <ComingSoonScreen
        title="Turf"
        eyebrow="Empire"
        headline="Own the block"
        body="Buy properties that pay you while you're away, then upgrade them. Collect your income from here."
      />
    </GameShell>
  );
}
