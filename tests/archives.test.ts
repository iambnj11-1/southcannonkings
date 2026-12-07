import { describe, expect, it } from "vitest";
import { GEAR } from "@/server/catalog/gear";
import { PROPERTIES } from "@/server/catalog/properties";
import { buildArchives } from "@/server/engine/archives";
import { characterStats } from "@/server/engine/loadout-math";

describe("buildArchives", () => {
  it("has a section for each kind of unlock, none of them empty", () => {
    const { sections } = buildArchives(1);
    expect(sections.map((section) => section.key)).toEqual(["jobs", "rivals", "weapons", "armor", "cars", "properties", "crew", "homes", "security"]);
    for (const section of sections) expect(section.entries.length, section.key).toBeGreaterThan(0);
  });

  it("counts what a Level 1 character has unlocked, and keeps the rest locked", () => {
    const { sections, unlocked, total } = buildArchives(1);
    expect(unlocked).toBeGreaterThan(0);
    expect(unlocked).toBeLessThan(total);
    for (const section of sections) for (const item of section.entries) expect(item.unlocked).toBe(item.minLevel <= 1);
  });

  it("unlocks everything at a high enough Level", () => {
    const { unlocked, total } = buildArchives(99);
    expect(unlocked).toBe(total);
  });

  it("unlocks more as Level goes up, never fewer", () => {
    let previous = -1;
    for (let level = 1; level <= 12; level++) {
      const { unlocked } = buildArchives(level);
      expect(unlocked).toBeGreaterThanOrEqual(previous);
      previous = unlocked;
    }
  });

  it("unlocks an item exactly at its Level", () => {
    const sword = GEAR.find((item) => item.slot === "weapon" && item.minLevel === 5)!;
    const find = (level: number) => buildArchives(level).sections.find((section) => section.key === "weapons")!.entries.find((entry) => entry.name === sword.name)!;
    expect(find(4).unlocked).toBe(false);
    expect(find(5).unlocked).toBe(true);
    const lounge = PROPERTIES.find((property) => property.key === "velvet_lounge")!;
    const entry = (level: number) => buildArchives(level).sections.find((section) => section.key === "properties")!.entries.find((item) => item.name === lounge.name)!;
    expect(entry(lounge.minLevel - 1).unlocked).toBe(false);
    expect(entry(lounge.minLevel).unlocked).toBe(true);
  });

  it("lists each section from the lowest Level to the highest", () => {
    for (const section of buildArchives(1).sections) {
      const levels = section.entries.map((item) => item.minLevel);
      expect(levels).toEqual([...levels].sort((a, b) => a - b));
    }
  });

  it("never lists the starter bike, which cannot be found", () => {
    const names = buildArchives(99).sections.flatMap((section) => section.entries.map((item) => item.name));
    expect(names).not.toContain("Old Bike");
  });

  it("counts the total as the sum of every entry", () => {
    const archives = buildArchives(5);
    expect(archives.total).toBe(archives.sections.reduce((sum, section) => sum + section.entries.length, 0));
  });
});

describe("characterStats", () => {
  it("lists the six attributes in order with their values", () => {
    const stats = characterStats({ strength: 5, dexterity: 6, endurance: 7, intelligence: 8, charisma: 9, street_smarts: 10 });
    expect(stats).toEqual([
      { label: "Strength", value: 5 },
      { label: "Dexterity", value: 6 },
      { label: "Endurance", value: 7 },
      { label: "Intelligence", value: 8 },
      { label: "Charisma", value: 9 },
      { label: "Street Smarts", value: 10 },
    ]);
  });

  it("shows missing or bad values as 0", () => {
    expect(characterStats({}).every((stat) => stat.value === 0)).toBe(true);
    expect(characterStats({ strength: "lots" })[0].value).toBeNaN();
  });
});
