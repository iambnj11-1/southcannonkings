import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { JobsPanel } from "@/components/game/JobsPanel";

export default async function JobsPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <JobsPanel />
    </GameShell>
  );
}
