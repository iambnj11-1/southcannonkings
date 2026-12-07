import { NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { deadGuard } from "@/server/api-guard";
import {
  buyBayUpgrade,
  buyRecoveryPass,
  buySecurityUpgrade,
  buyToolsUpgrade,
} from "@/server/engine/upgrades";
import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const character = await getCharacter();
  const dead = deadGuard(character);
  if (dead) return dead;
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const upgrade = String(body.upgrade ?? "security");
  const result =
    upgrade === "tools"
      ? await buyToolsUpgrade(String(character.id))
      : upgrade === "bay"
        ? await buyBayUpgrade(String(character.id))
        : upgrade === "recovery"
          ? await buyRecoveryPass(String(character.id))
          : await buySecurityUpgrade(String(character.id));
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
