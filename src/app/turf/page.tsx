import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getOwnedProperties } from "@/server/engine/turf";
import { getCrib } from "@/server/engine/crib";
import { getCrew } from "@/server/engine/crew";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getUnseenReports } from "@/server/engine/raids";
import { HUB_LINKS, TURF_TABS, pickTab } from "@/server/catalog/hub";
import { buildRiskSummary } from "@/server/engine/crib-math";
import { GameShell } from "@/components/game/GameShell";
import { TurfScreen } from "@/components/game/TurfScreen";

export default async function TurfPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  const requested = Array.isArray(tab) ? tab[0] : tab;
  // The crib is its own room now. Old links to /turf?tab=crib still land there.
  if (requested === "crib") redirect(HUB_LINKS.crib);
  // The key makes the screen start over when only ?tab= changes, so a link to another tab really switches.
  const initialTab = pickTab(requested, TURF_TABS, "income");
  const character = await getCharacter();
  if (!character) redirect("/create");
  const id = String(character.id);
  const [owned, crib, crew, bonuses, reports] = await Promise.all([
    getOwnedProperties(id),
    getCrib(id),
    getCrew(id),
    getPlayerBonuses(id),
    getUnseenReports(id),
  ]);

  const cash = Number(character.cash);
  const risk = buildRiskSummary({
    level: Number(character.level),
    heat: Number(character.heat ?? 0),
    cash,
    crib,
    crew,
    armor: bonuses.defense,
    now: Date.now(),
  });

  return (
    <GameShell character={character}>
      <TurfScreen
        key={initialTab}
        initialTab={initialTab}
        owned={owned}
        level={Number(character.level)}
        cash={cash}
        crew={crew}
        risk={risk}
        reports={reports}
        syncedAt={Number(character.last_synced_at)}
      />
    </GameShell>
  );
}
