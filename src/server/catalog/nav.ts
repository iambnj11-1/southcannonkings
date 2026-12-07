/**
 * The menu: one bar of sections across the top. Hover a section to see its options, each with a short
 * description. Pure data and logic, safe to import from the browser. Every `href` is a real page.
 */
export type NavKey = "hq" | "crib" | "lab" | "workshop" | "gang" | "garage" | "corner";

export interface SubItem {
  key: string;
  label: string;
  href: string;
  /** One line shown under the label in the hover menu. */
  blurb: string;
}

export interface NavSection {
  key: NavKey;
  label: string;
  /** Where the section's own button goes: its first submenu item, or its only page. */
  href: string;
  sub: readonly SubItem[];
}

export const NAV: readonly NavSection[] = [
  { key: "hq", label: "HQ", href: "/city", sub: [] },
  {
    key: "crib",
    label: "Crib",
    href: "/crib",
    sub: [
      { key: "room", label: "Room", href: "/crib", blurb: "Bank, rest, security and raid watch." },
      { key: "loadout", label: "Loadout", href: "/crib/loadout", blurb: "Your character, gear, items and stats." },
    ],
  },
  {
    key: "lab",
    label: "Lab",
    href: "/lab",
    sub: [
      { key: "research", label: "Research", href: "/lab", blurb: "Start a project to learn something new." },
      { key: "archives", label: "Research archives", href: "/lab/archives", blurb: "Everything you have unlocked." },
    ],
  },
  {
    key: "workshop",
    label: "Workshop",
    href: "/workshop",
    sub: [
      { key: "facilities", label: "Build facilities", href: "/workshop", blurb: "Your places, and the dig sites still to build." },
      { key: "armory", label: "Armory", href: "/workshop/armory", blurb: "Buy and upgrade weapons and armor." },
    ],
  },
  {
    key: "gang",
    label: "Gang",
    href: "/gang",
    sub: [
      { key: "crew", label: "Crew", href: "/gang", blurb: "Hire, heal and train your OGs." },
      { key: "jobs", label: "Jobs", href: "/jobs", blurb: "Work the streets for cash." },
      { key: "fights", label: "Fights", href: "/fight", blurb: "Take on rival crews." },
      { key: "turf", label: "Turf", href: "/turf", blurb: "Properties that earn while you are away." },
      { key: "jail", label: "Jail", href: "/jail", blurb: "Serve your time or pay bail." },
      { key: "memorial", label: "Memorial", href: "/memorial", blurb: "The ones we lost." },
    ],
  },
  {
    key: "garage",
    label: "Garage",
    href: "/garage",
    sub: [
      { key: "room", label: "Garage", href: "/garage", blurb: "Your cars, tuning and the cars you steal." },
      { key: "chop", label: "Chop Shop", href: "/chop-shop", blurb: "Strip cars for parts and cash on a timer." },
    ],
  },
  { key: "corner", label: "Corner", href: "/cannon-corner", sub: [] },
];

export interface NavState {
  section: NavKey | null;
  sub: string | null;
}

/** Which section and submenu item a page belongs to. */
export function activeNav(pathname: string): NavState {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  switch (path) {
    case "/":
    case "/city":
      return { section: "hq", sub: null };
    case "/crib":
    case "/safe-house":
      return { section: "crib", sub: "room" };
    // Your character (skills, profile) is part of the Loadout.
    case "/crib/loadout":
    case "/crib/items":
    case "/character":
      return { section: "crib", sub: "loadout" };
    case "/lab":
      return { section: "lab", sub: "research" };
    case "/lab/archives":
      return { section: "lab", sub: "archives" };
    case "/workshop":
      return { section: "workshop", sub: "facilities" };
    case "/workshop/armory":
      return { section: "workshop", sub: "armory" };
    case "/gang":
      return { section: "gang", sub: "crew" };
    case "/jobs":
      return { section: "gang", sub: "jobs" };
    case "/fight":
      return { section: "gang", sub: "fights" };
    case "/turf":
      return { section: "gang", sub: "turf" };
    case "/jail":
      return { section: "gang", sub: "jail" };
    case "/memorial":
      return { section: "gang", sub: "memorial" };
    case "/garage":
    case "/garage/personal":
      return { section: "garage", sub: "room" };
    case "/chop-shop":
      return { section: "garage", sub: "chop" };
    case "/cannon-corner":
      return { section: "corner", sub: null };
  }
  // The pages behind the grid pictures belong to the Workshop, where the grid lives.
  if (path.startsWith("/place/")) return { section: "workshop", sub: "facilities" };
  return { section: null, sub: null };
}
