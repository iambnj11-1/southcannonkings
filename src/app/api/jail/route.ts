import { NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { postBail } from "@/server/engine/lifecycle";

export async function POST() {
  const character = await getCharacter();
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });
  const result = await postBail(String(character.id));
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
