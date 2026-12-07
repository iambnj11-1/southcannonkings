import { notFound, redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { findPlace } from "@/server/catalog/places";
import { heatBand, incomePerHour } from "@/server/engine/hub-math";
import { getOwnedProperties } from "@/server/engine/turf";
import { GameShell } from "@/components/game/GameShell";
import { PlaceRoom } from "@/components/game/PlaceRoom";

export default async function PlacePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const place = findPlace(key);
  if (!place) notFound();

  const character = await getCharacter();
  if (!character) redirect("/create");

  // One live number for the places that have one. The rest are just the picture and a button.
  let fact: string | null = null;
  if (place.key === "heat") {
    const heat = Number(character.heat ?? 0);
    fact = `Heat ${heat}% · ${heatBand(heat)}`;
  } else if (place.key === "gym") {
    const points = Number(character.unspent_skill_points ?? 0);
    fact = points > 0 ? `${points} skill point${points === 1 ? "" : "s"} to spend` : "No skill points to spend";
  } else if (place.key === "lounge") {
    fact = `Your properties earn $${incomePerHour(await getOwnedProperties(String(character.id))).toLocaleString()} / hr`;
  }

  return (
    <GameShell character={character}>
      <PlaceRoom place={place} fact={fact} />
    </GameShell>
  );
}
