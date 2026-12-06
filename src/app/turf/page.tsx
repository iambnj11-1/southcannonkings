import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { getOwnedProperties } from "@/server/engine/turf";
import { getCrib } from "@/server/engine/crib";
import { getCrew } from "@/server/engine/crew";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getUnseenReports } from "@/server/engine/raids";
import { TURF_TABS, pickTab } from "@/server/catalog/hub";
import { crewBonuses, crewSlots, raidChance, raidPower, totalDefense } from "@/server/engine/crib-math";
import { GameShell } from "@/components/game/GameShell";
import { TurfScreen } from "@/components/game/TurfScreen";

export default async function TurfPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  // The key makes the screen start over when only ?tab= changes, so a link to another tab really switches.
  const initialTab = pickTab(Array.isArray(tab) ? tab[0] : tab, TURF_TABS, "income");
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
  const heat = Number(character.heat ?? 0);
  const { lookout, muscle } = crewBonuses(crew, Date.now());
  const risk = {
    defense: totalDefense({ security: crib.security, muscle, armor: bonuses.defense }),
    power: raidPower({ level: Number(character.level), heat, cashOnHand: cash }),
    chance: raidChance({ heat, cashOnHand: cash, lookout }),
    lookout,
    muscle,
    slots: crewSlots(crib.level),
  };

  return (
    <GameShell character={character}>
      <TurfScreen
        key={initialTab}
        initialTab={initialTab}
        owned={owned}
        level={Number(character.level)}
        cash={cash}
        bank={Number(character.bank_cash ?? 0)}
        crib={crib}
        crew={crew}
        risk={risk}
        reports={reports}
        syncedAt={Number(character.last_synced_at)}
      />
    </GameShell>
  );
}
