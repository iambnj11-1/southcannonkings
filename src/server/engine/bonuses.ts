import { getActiveCarBonuses } from "@/server/engine/garage";
import { getGearTiers } from "@/server/engine/gear";
import { gearBonuses } from "@/server/engine/gear-math";
import { getCrew } from "@/server/engine/crew";
import { getResearchBonuses } from "@/server/engine/research";
import { crewDaily } from "@/server/engine/crib-math";

export interface PlayerBonuses {
  attack: number;
  defense: number;
  jobSuccess: number;
  heatReduction: number;
  bustReduction: number;
  /** The part of `heatReduction` that comes from lookouts, shown on the Jobs screen. */
  crewHeatCut: number;
  /** The part of `attack` that comes from muscle, shown on the Fight screen. */
  crewFightPower: number;
}

/** Everything gear, the active whip and the crew add to a character, in one place. */
export async function getPlayerBonuses(characterId: string): Promise<PlayerBonuses> {
  const gear = gearBonuses(await getGearTiers(characterId));
  const car = await getActiveCarBonuses(characterId);
  const crew = crewDaily(await getCrew(characterId), Date.now());
  const research = await getResearchBonuses(characterId);
  return {
    attack: gear.attack + crew.fightPower + research.attack,
    defense: gear.defense + car.defense + research.defense,
    jobSuccess: car.jobSuccess + research.jobSuccess,
    heatReduction: car.heatReduction + crew.heatCut + research.heatReduction,
    bustReduction: car.bustReduction + research.bustReduction,
    crewHeatCut: crew.heatCut,
    crewFightPower: crew.fightPower,
  };
}
