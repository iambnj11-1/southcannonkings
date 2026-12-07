import type { GridKey } from "@/server/catalog/hub";

/**
 * The simple pages behind the hub pictures. Each one is the full picture, a few words about the place,
 * and a button or two to the screen it stands for. The Crib and Garage have their own screens already.
 */
export type PlaceKey = Exclude<GridKey, "crib" | "garage">;

export interface PlaceAction {
  label: string;
  href: string;
}

export interface Place {
  key: PlaceKey;
  title: string;
  /** Surface, or which underground level. */
  where: string;
  blurb: string;
  actions: PlaceAction[];
  /** Size of the full picture in pixels. */
  image: { width: number; height: number };
}

const LOCATION = { width: 1408, height: 768 } as const;

export const PLACES: Record<PlaceKey, Place> = {
  hq: {
    key: "hq",
    title: "South Cannon HQ",
    where: "Surface",
    blurb: "The walled compound where every job starts. Work the streets from here.",
    actions: [{ label: "Street jobs", href: "/jobs" }],
    image: LOCATION,
  },
  eastside: {
    key: "eastside",
    title: "Eastside Turf",
    where: "Surface",
    blurb: "Rival crews run this side of the river. Pick a fight and take their cash.",
    actions: [{ label: "Fight rivals", href: "/fight" }],
    image: LOCATION,
  },
  airfield: {
    key: "airfield",
    title: "Private Airfield",
    where: "Surface",
    blurb: "Jets, hangars and long-range work. It isn't open yet. Downtown is still locked.",
    actions: [],
    image: LOCATION,
  },
  lounge: {
    key: "lounge",
    title: "Raven Sky Lounge",
    where: "Surface",
    blurb: "Late nights, big envelopes. Your properties pay out from here.",
    actions: [{ label: "Turf and income", href: "/turf" }],
    image: LOCATION,
  },
  chop: {
    key: "chop",
    title: "The Chop",
    where: "Surface",
    blurb: "Strip stolen cars for parts and cash on a timer.",
    actions: [{ label: "Open the Chop Shop", href: "/chop-shop" }],
    image: LOCATION,
  },
  armory: {
    key: "armory",
    title: "The Armory",
    where: "Level 1",
    blurb: "Weapons and armor for jobs, fights and raids.",
    actions: [{ label: "Open the Armory", href: "/workshop/armory" }],
    image: LOCATION,
  },
  gym: {
    key: "gym",
    title: "The Gym",
    where: "Level 2",
    blurb: "Train up and spend your skill points.",
    actions: [{ label: "Spend skill points", href: "/character?view=skills" }],
    image: LOCATION,
  },
  heat: {
    key: "heat",
    title: "Heat Room",
    where: "Level 2",
    blurb: "What the police know about you. Heat rises with street work, and more Heat means more arrest risk.",
    actions: [],
    image: { width: 1672, height: 941 },
  },
};

export const PLACE_KEYS = Object.keys(PLACES) as PlaceKey[];

/** A place by key, or undefined for anything that is not one of the pages above. */
export function findPlace(key: string): Place | undefined {
  return (PLACE_KEYS as string[]).includes(key) ? PLACES[key as PlaceKey] : undefined;
}
