import { NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { syncPassiveIncome } from "@/server/engine/passive-sync";

export async function GET() {
  const character = await getCharacter();
  if (!character) return NextResponse.json({ character: null });

  await syncPassiveIncome(String(character.id));
  const refreshed = await getCharacter();
  return NextResponse.json({ character: refreshed });
}
