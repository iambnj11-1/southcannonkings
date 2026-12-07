import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { deadGuard } from "@/server/api-guard";
import { buyRecovery } from "@/server/engine/cannon-corner";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const character = await getCharacter();
  const dead = deadGuard(character);
  if (dead) return dead;
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });

  const result = await buyRecovery(String(character.id), String(body.item ?? ""));
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
