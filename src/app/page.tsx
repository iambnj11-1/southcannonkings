import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
export default async function HomePage() {
  let character = await getCharacter();
  if (!character) redirect("/create");

  redirect("/city");
}
