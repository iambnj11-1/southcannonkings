import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GRID_PLACES } from "@/server/catalog/hub";
import { NAV, activeNav, type NavKey } from "@/server/catalog/nav";

const pathOf = (href: string) => new URL(href, "http://x").pathname;
const pageExists = (pathname: string) => existsSync(new URL(`../src/app${pathname === "/" ? "" : pathname}/page.tsx`, import.meta.url));

describe("menu", () => {
  it("lists the seven sections in order", () => {
    expect(NAV.map((section) => section.key)).toEqual(["hq", "crib", "lab", "workshop", "gang", "garage", "corner"]);
    expect(NAV.map((section) => section.label)).toEqual(["HQ", "Crib", "Lab", "Workshop", "Gang", "Garage", "Corner"]);
  });

  it("has the submenus you asked for", () => {
    const subs = (key: NavKey) => NAV.find((section) => section.key === key)!.sub.map((item) => item.label);
    expect(subs("hq")).toEqual([]);
    expect(subs("crib")).toEqual(["Room", "Loadout", "Items"]);
    expect(subs("lab")).toEqual(["Skills", "Profile"]);
    expect(subs("workshop")).toEqual(["Build facilities", "Armory"]);
    expect(subs("gang")).toEqual(["Crew", "Jobs", "Fights", "Turf"]);
    expect(subs("garage")).toEqual(["Garage", "Personal garage", "Chop Shop"]);
    expect(subs("corner")).toEqual([]);
  });

  it("gives every section and item a unique key within its menu", () => {
    expect(new Set(NAV.map((section) => section.key)).size).toBe(NAV.length);
    for (const section of NAV) expect(new Set(section.sub.map((item) => item.key)).size).toBe(section.sub.length);
  });

  it("sends every link to a page that exists", () => {
    for (const section of NAV) {
      expect(pageExists(pathOf(section.href)), `${section.label}: ${section.href}`).toBe(true);
      for (const item of section.sub) expect(pageExists(pathOf(item.href)), `${section.label} > ${item.label}: ${item.href}`).toBe(true);
    }
  });

  it("opens each section on its first submenu item", () => {
    for (const section of NAV.filter((entry) => entry.sub.length > 0)) expect(section.href).toBe(section.sub[0].href);
  });

  it("sends every hub grid picture to a page that exists", () => {
    for (const spot of GRID_PLACES) expect(pageExists(pathOf(spot.href)) || spot.href.startsWith("/place/"), spot.href).toBe(true);
  });
});

describe("activeNav", () => {
  it("finds the section and item for every menu link", () => {
    for (const section of NAV) {
      const state = activeNav(pathOf(section.href), new URL(section.href, "http://x").searchParams.get("view"));
      expect(state.section, section.href).toBe(section.key);
      for (const item of section.sub) {
        const itemState = activeNav(pathOf(item.href), new URL(item.href, "http://x").searchParams.get("view"));
        expect(itemState, item.href).toEqual({ section: section.key, sub: item.key });
      }
    }
  });

  it("puts HQ and the root on HQ", () => {
    expect(activeNav("/city")).toEqual({ section: "hq", sub: null });
    expect(activeNav("/")).toEqual({ section: "hq", sub: null });
  });

  it("puts Jobs, Fights and Turf under Gang", () => {
    expect(activeNav("/jobs")).toEqual({ section: "gang", sub: "jobs" });
    expect(activeNav("/fight")).toEqual({ section: "gang", sub: "fights" });
    expect(activeNav("/turf")).toEqual({ section: "gang", sub: "turf" });
  });

  it("puts the Safe House in the Crib, the Chop Shop in the Garage and the Chop pages in the Workshop", () => {
    expect(activeNav("/safe-house")).toEqual({ section: "crib", sub: "room" });
    expect(activeNav("/chop-shop")).toEqual({ section: "garage", sub: "chop" });
    expect(activeNav("/place/gym")).toEqual({ section: "workshop", sub: "facilities" });
    expect(activeNav("/place/chop")).toEqual({ section: "workshop", sub: "facilities" });
  });

  it("picks the Lab item from the view and defaults to Skills", () => {
    expect(activeNav("/character", "profile")).toEqual({ section: "lab", sub: "profile" });
    expect(activeNav("/character", "skills")).toEqual({ section: "lab", sub: "skills" });
    expect(activeNav("/character", null)).toEqual({ section: "lab", sub: "skills" });
    expect(activeNav("/character", "anything-else")).toEqual({ section: "lab", sub: "skills" });
  });

  it("ignores a trailing slash and reports nothing for unknown pages", () => {
    expect(activeNav("/crib/")).toEqual({ section: "crib", sub: "room" });
    expect(activeNav("/nowhere")).toEqual({ section: null, sub: null });
    expect(activeNav("/create")).toEqual({ section: null, sub: null });
  });
});
