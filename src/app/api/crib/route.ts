import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { deposit, upgradeHome, upgradeSecurity, withdraw } from "@/server/engine/crib";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const character = await getCharacter();
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });

  const id = String(character.id);
  const result =
    body.action === "deposit" ? await deposit(id, body.amount)
    : body.action === "withdraw" ? await withdraw(id, body.amount)
    : body.action === "home" ? await upgradeHome(id)
    : body.action === "security" ? await upgradeSecurity(id)
    : { ok: false as const, reason: "Unknown action." };
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
