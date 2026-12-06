import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { CharacterCreator } from "@/components/game/CharacterCreator";

export default async function CreatePage() {
  const character = await getCharacter();
  if (character) redirect("/");

  return <CharacterCreator />;
}
