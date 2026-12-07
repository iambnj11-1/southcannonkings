import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getOwnedProperties } from "@/server/engine/turf";
import { HUB_LINKS } from "@/server/catalog/hub";
import { GameShell } from "@/components/game/GameShell";
import { SplashPage } from "@/components/game/SplashPage";
import { TurfScreen } from "@/components/game/TurfScreen";

export default async function TurfPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  const requested = Array.isArray(tab) ? tab[0] : tab;
  // Old links: the crib and the crew each have their own pages now.
  if (requested === "crib") redirect(HUB_LINKS.crib);
  if (requested === "crew") redirect("/gang");

  const character = await getCharacter();
  if (!character) redirect("/create");
  const owned = await getOwnedProperties(String(character.id));

  return (
    <GameShell character={character}>
      <SplashPage art="lounge">
        <TurfScreen owned={owned} level={Number(character.level)} cash={Number(character.cash)} syncedAt={Number(character.last_synced_at)} />
      </SplashPage>
    </GameShell>
  );
}
