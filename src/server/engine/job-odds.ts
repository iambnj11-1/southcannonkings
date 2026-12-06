import { STREET_JOBS } from "@/server/catalog/jobs";
import { getGearTiers } from "@/server/engine/gear";
import { gearBonuses } from "@/server/engine/gear-math";
import { streetJobSuccessChance } from "@/server/engine/job-math";

/** Success chance per street job for this character, shown before they commit Energy. */
export async function getStreetJobOdds(character: Record<string, unknown>) {
  const gear = gearBonuses(await getGearTiers(String(character.id)));
  return Object.fromEntries(
    STREET_JOBS.map((job) => {
      const column = job.attribute === "streetSmarts" ? "street_smarts" : job.attribute;
      return [job.key, streetJobSuccessChance(Number(character[column] ?? 5), Number(character.heat ?? 0), gear.jobSuccess)];
    }),
  ) as Record<string, number>;
}
