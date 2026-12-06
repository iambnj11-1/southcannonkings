import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { ComingSoonScreen } from "@/components/game/ComingSoonScreen";

export default async function FightPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <ComingSoonScreen
        title="Fight"
        eyebrow="South Cannon"
        headline="Take on rival crews"
        body="Pick a rival, see your odds and what's at stake, then fight. Your stats and gear decide the result."
        link={{ href: "/gear", label: "Check your gear" }}
      />
    </GameShell>
  );
}
