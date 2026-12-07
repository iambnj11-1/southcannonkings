/**
 * Lab research. One project runs at a time. You pay up front, wait out the timer, and the project's bonus
 * is yours for good. Pure data, safe to import from the browser.
 */
export type ResearchTrack = "weapons" | "cars" | "street";

/** What a finished project adds, in the same units as gear and car bonuses. */
export interface ResearchEffect {
  attack?: number;
  defense?: number;
  jobSuccess?: number;
  heatReduction?: number;
  bustReduction?: number;
}

export interface ResearchProject {
  key: string;
  name: string;
  track: ResearchTrack;
  blurb: string;
  cost: number;
  minutes: number;
  minLevel: number;
  /** A project that must be finished first. */
  requires?: string;
  effect: ResearchEffect;
  /** The effect in words, shown on the card. */
  effectText: string;
}

export const RESEARCH_TRACKS: { key: ResearchTrack; title: string; blurb: string }[] = [
  { key: "weapons", title: "Weapons", blurb: "Modified weapons and ammo." },
  { key: "cars", title: "Cars", blurb: "Better parts for every ride." },
  { key: "street", title: "Street", blurb: "Tricks that keep you out of cuffs." },
];

export const RESEARCH_PROJECTS: ResearchProject[] = [
  { key: "hardened_plates", name: "Hardened Plates", track: "weapons", blurb: "Steel plating for vests and doors.", cost: 1500, minutes: 45, minLevel: 4, effect: { defense: 4 }, effectText: "+4 Defense" },
  { key: "modified_rounds", name: "Modified Ammo", track: "weapons", blurb: "Hand-loaded rounds that hit harder.", cost: 4000, minutes: 120, minLevel: 7, requires: "hardened_plates", effect: { attack: 5 }, effectText: "+5 fight Attack" },
  { key: "quiet_engines", name: "Quiet Engines", track: "cars", blurb: "Mufflers and tuned timing. Nobody hears you leave.", cost: 2000, minutes: 60, minLevel: 5, effect: { heatReduction: 1 }, effectText: "-1 Heat per street job" },
  { key: "race_parts", name: "Race-grade Parts", track: "cars", blurb: "Parts that never touched a showroom.", cost: 5000, minutes: 180, minLevel: 8, requires: "quiet_engines", effect: { jobSuccess: 3 }, effectText: "+3% job success" },
  { key: "burner_network", name: "Burner Network", track: "street", blurb: "Throwaway phones and a few friendly dispatchers.", cost: 3000, minutes: 90, minLevel: 6, effect: { bustReduction: 3 }, effectText: "-3% bust arrest risk" },
];

export const findProject = (key: string) => RESEARCH_PROJECTS.find((project) => project.key === key);
