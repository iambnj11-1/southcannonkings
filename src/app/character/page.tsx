import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { CharacterProfile } from "@/components/game/CharacterProfile";

export default async function CharacterPage({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  const requested = Array.isArray(view) ? view[0] : view;
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <CharacterProfile key={requested} character={character} view={requested === "profile" ? "profile" : "skills"} />
    </GameShell>
  );
}
