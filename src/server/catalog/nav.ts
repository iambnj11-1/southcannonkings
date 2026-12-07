/**
 * The menu: one bar of sections across the top, and a row of submenu items under the section you are in.
 * Pure data and logic, safe to import from the browser. Every `href` is a real page.
 */
export type NavKey = "hq" | "crib" | "lab" | "workshop" | "gang" | "garage" | "corner";

export interface SubItem {
  key: string;
  label: string;
  href: string;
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
      { key: "room", label: "Room", href: "/crib" },
      { key: "loadout", label: "Loadout", href: "/crib/loadout" },
      { key: "items", label: "Items", href: "/crib/items" },
    ],
  },
  {
    key: "lab",
    label: "Lab",
    href: "/character?view=skills",
    sub: [
      { key: "skills", label: "Skills", href: "/character?view=skills" },
      { key: "profile", label: "Profile", href: "/character?view=profile" },
    ],
  },
  {
    key: "workshop",
    label: "Workshop",
    href: "/workshop",
    sub: [
      { key: "facilities", label: "Build facilities", href: "/workshop" },
      { key: "armory", label: "Armory", href: "/workshop/armory" },
    ],
  },
  {
    key: "gang",
    label: "Gang",
    href: "/gang",
    sub: [
      { key: "crew", label: "Crew", href: "/gang" },
      { key: "jobs", label: "Jobs", href: "/jobs" },
      { key: "fights", label: "Fights", href: "/fight" },
      { key: "turf", label: "Turf", href: "/turf" },
    ],
  },
  {
    key: "garage",
    label: "Garage",
    href: "/garage",
    sub: [
      { key: "room", label: "Garage", href: "/garage" },
      { key: "personal", label: "Personal garage", href: "/garage/personal" },
      { key: "chop", label: "Chop Shop", href: "/chop-shop" },
    ],
  },
  { key: "corner", label: "Corner", href: "/cannon-corner", sub: [] },
];

export interface NavState {
  section: NavKey | null;
  sub: string | null;
}

/** Which section and submenu item a page belongs to. `view` is the `?view=` value on the Lab pages. */
export function activeNav(pathname: string, view?: string | null): NavState {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  switch (path) {
    case "/":
    case "/city":
      return { section: "hq", sub: null };
    case "/crib":
    case "/safe-house":
      return { section: "crib", sub: "room" };
    case "/crib/loadout":
      return { section: "crib", sub: "loadout" };
    case "/crib/items":
      return { section: "crib", sub: "items" };
    case "/character":
      return { section: "lab", sub: view === "profile" ? "profile" : "skills" };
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
    case "/garage":
      return { section: "garage", sub: "room" };
    case "/garage/personal":
      return { section: "garage", sub: "personal" };
    case "/chop-shop":
      return { section: "garage", sub: "chop" };
    case "/cannon-corner":
      return { section: "corner", sub: null };
  }
  // The pages behind the grid pictures belong to the Workshop, where the grid lives.
  if (path.startsWith("/place/")) return { section: "workshop", sub: "facilities" };
  return { section: null, sub: null };
}
