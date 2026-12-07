import { CARS } from "@/server/catalog/cars";
import { CRIB_LEVELS, SECURITY_LEVELS } from "@/server/catalog/crib";
import { RIVALS } from "@/server/catalog/fights";
import { GEAR } from "@/server/catalog/gear";
import { STREET_JOBS, findTier } from "@/server/catalog/jobs";
import { OGS } from "@/server/catalog/ogs";
import { PROPERTIES } from "@/server/catalog/properties";

/** Pure and safe to import from the browser. */
export interface ArchiveEntry {
  name: string;
  minLevel: number;
  unlocked: boolean;
}

export interface ArchiveSection {
  key: string;
  title: string;
  entries: ArchiveEntry[];
}

export interface Archives {
  sections: ArchiveSection[];
  unlocked: number;
  total: number;
}

/**
 * Everything in the game that unlocks with Level, and whether you have it yet. Research projects will add
 * to this later; for now the archives show what your Level has opened up.
 */
export function buildArchives(level: number): Archives {
  const entry = (name: string, minLevel: number): ArchiveEntry => ({ name, minLevel, unlocked: level >= minLevel });
  const byLevel = (a: ArchiveEntry, b: ArchiveEntry) => a.minLevel - b.minLevel;

  const sections: ArchiveSection[] = [
    { key: "jobs", title: "Street jobs", entries: STREET_JOBS.map((job) => entry(job.name, findTier(job.tier).minLevel)) },
    { key: "rivals", title: "Rivals", entries: RIVALS.map((rival) => entry(rival.name, rival.minLevel)) },
    { key: "weapons", title: "Weapons", entries: GEAR.filter((item) => item.slot === "weapon").map((item) => entry(item.name, item.minLevel)) },
    { key: "armor", title: "Armor", entries: GEAR.filter((item) => item.slot === "armor").map((item) => entry(item.name, item.minLevel)) },
    { key: "cars", title: "Cars", entries: CARS.filter((car) => car.weight > 0).map((car) => entry(car.name, car.minLevel)) },
    { key: "properties", title: "Properties", entries: PROPERTIES.map((property) => entry(property.name, property.minLevel)) },
    { key: "crew", title: "Crew", entries: OGS.map((og) => entry(og.name, og.minLevel)) },
    { key: "homes", title: "Homes", entries: CRIB_LEVELS.filter((home) => home.level > 1).map((home) => entry(home.name, home.minLevel)) },
    { key: "security", title: "Security", entries: SECURITY_LEVELS.map((item) => entry(item.name, item.minLevel)) },
  ].map((section) => ({ ...section, entries: [...section.entries].sort(byLevel) }));

  const all = sections.flatMap((section) => section.entries);
  return { sections, unlocked: all.filter((item) => item.unlocked).length, total: all.length };
}
