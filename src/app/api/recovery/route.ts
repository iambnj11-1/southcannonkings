import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { recoverCharacter, type RestKind } from "@/server/engine/recovery";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const kind = body.kind as RestKind;
  if (kind !== "safe-house" && kind !== "nap") {
    return NextResponse.json({ ok: false, reason: "Choose a valid recovery action." }, { status: 400 });
  }

  const character = await getCharacter();
  if (!character) {
    return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });
  }

  const result = await recoverCharacter(String(character.id), kind);
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
