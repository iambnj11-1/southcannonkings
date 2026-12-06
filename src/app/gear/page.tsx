import { redirect } from "next/navigation";
import { getCharacter } from "@/server/db/characters";
import { GameShell } from "@/components/game/GameShell";
import { ComingSoonScreen } from "@/components/game/ComingSoonScreen";

const SLOTS = ["Weapon", "Armor", "Vehicle"];

export default async function GearPage() {
  const character = await getCharacter();
  if (!character) redirect("/create");
  return (
    <GameShell character={character}>
      <ComingSoonScreen
        title="Gear"
        eyebrow="Loadout"
        headline="Stock the Armory"
        body="Buy a weapon, armor and a vehicle to boost your fights and jobs. Cash finally has somewhere big to go."
      >
        <div className="slot-row" aria-label="Loadout slots">
          {SLOTS.map((slot) => (
            <div className="slot" key={slot}>
              <strong>{slot}</strong>
              <small>Empty</small>
            </div>
          ))}
        </div>
      </ComingSoonScreen>
    </GameShell>
  );
}
