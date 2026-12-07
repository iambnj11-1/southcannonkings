import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { deadGuard } from "@/server/api-guard";
import { buyProperty, collectIncome, upgradeProperty } from "@/server/engine/turf";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const character = await getCharacter();
  const dead = deadGuard(character);
  if (dead) return dead;
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });

  const id = String(character.id);
  const key = String(body.property ?? "");
  const result =
    body.action === "collect" ? await collectIncome(id)
    : body.action === "buy" ? await buyProperty(id, key)
    : body.action === "upgrade" ? await upgradeProperty(id, key)
    : { ok: false as const, reason: "Unknown action." };
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
