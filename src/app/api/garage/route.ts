import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { deadGuard } from "@/server/api-guard";
import { driveCar, sellCar, stealCar, tuneCar } from "@/server/engine/garage";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const character = await getCharacter();
  const dead = deadGuard(character);
  if (dead) return dead;
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });

  const id = String(character.id);
  const carId = String(body.carId ?? "");
  const result =
    body.action === "drive" ? await driveCar(id, carId)
    : body.action === "tune" ? await tuneCar(id, carId, String(body.part ?? ""))
    : body.action === "sell" ? await sellCar(id, carId)
    : body.action === "steal" ? await stealCar(id)
    : { ok: false as const, reason: "Unknown action." };
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
