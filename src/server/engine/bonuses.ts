import { getActiveCarBonuses } from "@/server/engine/garage";
import { getGearTiers } from "@/server/engine/gear";
import { gearBonuses } from "@/server/engine/gear-math";

export interface PlayerBonuses {
  attack: number;
  defense: number;
  jobSuccess: number;
  heatReduction: number;
  bustReduction: number;
}

/** Everything gear and the active whip add to a character, in one place. */
export async function getPlayerBonuses(characterId: string): Promise<PlayerBonuses> {
  const gear = gearBonuses(await getGearTiers(characterId));
  const car = await getActiveCarBonuses(characterId);
  return {
    attack: gear.attack,
    defense: gear.defense + car.defense,
    jobSuccess: car.jobSuccess,
    heatReduction: car.heatReduction,
    bustReduction: car.bustReduction,
  };
}
