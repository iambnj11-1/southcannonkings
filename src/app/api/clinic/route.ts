import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { deadGuard } from "@/server/api-guard";
import { buyHealthItem, visitClinic } from "@/server/engine/healing";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const character = await getCharacter();
  const dead = deadGuard(character);
  if (dead) return dead;
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });

  const id = String(character.id);
  const result = body.action === "item" ? await buyHealthItem(id, String(body.item ?? "")) : body.action === "clinic" ? await visitClinic(id) : null;
  if (!result) return NextResponse.json({ ok: false, reason: "Unknown action." }, { status: 400 });
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
