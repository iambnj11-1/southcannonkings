import { NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";

export async function GET() {
  const character = await getCharacter();
  if (!character) return NextResponse.json({ character: null });

  const refreshed = await getCharacter();
  return NextResponse.json({ character: refreshed });
}
