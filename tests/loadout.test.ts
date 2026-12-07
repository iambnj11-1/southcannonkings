import { describe, expect, it } from "vitest";
import { findCar } from "@/server/catalog/cars";
import { GEAR, findGear } from "@/server/catalog/gear";
import type { Car } from "@/server/engine/car-math";
import { loadoutRows } from "@/server/engine/loadout-math";

const car = (overrides: Partial<Car> = {}): Car => ({
  id: "k1", modelKey: "old_bike", condition: 80, engine: 0, tires: 0, paint: 0, armor: 0, isActive: true, ...overrides,
});

describe("loadoutRows", () => {
  it("always shows a weapon, an armor and a ride row, in that order", () => {
    expect(loadoutRows({}, undefined).map((row) => row.key)).toEqual(["weapon", "armor", "ride"]);
  });

  it("shows empty slots and no ride, and points you to where to get them", () => {
    const [weapon, armor, ride] = loadoutRows({}, undefined);
    expect(weapon).toMatchObject({ name: null });
    expect(weapon.detail).toContain("Armory");
    expect(armor).toMatchObject({ name: null });
    expect(ride).toMatchObject({ name: null });
    expect(ride.detail).toContain("Garage");
  });

  it("shows the tier you own in each slot with its bonus", () => {
    const [weapon, armor] = loadoutRows({ weapon: 2, armor: 3 }, undefined);
    expect(weapon).toMatchObject({ name: findGear("weapon", 2)!.name, detail: `+${findGear("weapon", 2)!.bonus} Attack` });
    expect(armor).toMatchObject({ name: findGear("armor", 3)!.name, detail: `+${findGear("armor", 3)!.bonus} Defense` });
  });

  it("shows only the tier you own, never the ones for sale", () => {
    for (const item of GEAR) {
      const rows = loadoutRows({ [item.slot]: item.tier }, undefined);
      const row = rows.find((entry) => entry.key === item.slot)!;
      expect(row.name).toBe(item.name);
    }
  });

  it("shows the ride you are driving with its condition and bonuses", () => {
    const ride = loadoutRows({}, car())[2];
    expect(ride.name).toBe(findCar("old_bike")!.name);
    expect(ride.detail).toContain("80% condition");
    expect(ride.detail).toContain("+1% jobs");
  });

  it("lists tuning bonuses only when the car has them", () => {
    const plain = loadoutRows({}, car({ modelKey: "old_school_delta_88" }))[2].detail;
    expect(plain).not.toContain("Heat");
    expect(plain).not.toContain("bust");
    const tuned = loadoutRows({}, car({ modelKey: "old_school_delta_88", engine: 2, tires: 3, paint: 1, armor: 2 }))[2].detail;
    expect(tuned).toContain("+5% jobs");
    expect(tuned).toContain("-3 Heat per job");
    expect(tuned).toContain("-2% bust risk");
    expect(tuned).toContain("+4 Defense");
  });

  it("treats a ride with an unknown model as no ride", () => {
    expect(loadoutRows({}, car({ modelKey: "retired_model" }))[2].name).toBeNull();
  });
});
