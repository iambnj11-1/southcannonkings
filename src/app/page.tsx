import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { syncPassiveIncome } from "@/server/engine/passive-sync";
export default async function HomePage() {
  let character = await getCharacter();
  if (!character) redirect("/create");

  await syncPassiveIncome(String(character.id));
  redirect("/city");
}
