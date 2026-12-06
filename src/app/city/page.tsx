import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getUnseenReports } from "@/server/engine/raids";
import { summarizeReports } from "@/server/engine/raid-report";
import { GameShell } from "@/components/game/GameShell";
import { HomeScreen } from "@/components/game/HomeScreen";

export default async function CityPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");

  const reports = await getUnseenReports(String(character.id));
  const summary = summarizeReports(reports);
  return (
    <GameShell character={character}>
      <HomeScreen character={character} raidAlert={reports.length > 0 ? { count: summary.count, lost: summary.lost } : null} />
    </GameShell>
  );
}
