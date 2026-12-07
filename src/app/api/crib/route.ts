import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { deadGuard } from "@/server/api-guard";
import { healOg, hireOg, trainOg } from "@/server/engine/crew";
import { markReportsSeen } from "@/server/engine/raids";
import { deposit, upgradeHome, upgradeSecurity, withdraw } from "@/server/engine/crib";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const character = await getCharacter();
  const dead = deadGuard(character);
  if (dead) return dead;
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });

  const id = String(character.id);
  const result =
    body.action === "deposit" ? await deposit(id, body.amount)
    : body.action === "withdraw" ? await withdraw(id, body.amount)
    : body.action === "home" ? await upgradeHome(id)
    : body.action === "security" ? await upgradeSecurity(id)
    : body.action === "seen" ? await markReportsSeen(id)
    : body.action === "hire" ? await hireOg(id, String(body.og ?? ""))
    : body.action === "heal" ? await healOg(id, String(body.og ?? ""))
    : body.action === "train" ? await trainOg(id, String(body.og ?? ""))
    : { ok: false as const, reason: "Unknown action." };
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
