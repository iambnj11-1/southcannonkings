import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/server/db/characters";
import { runStreetJob } from "@/server/engine/jobs";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const character = await getCharacter();
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });

  const result = await runStreetJob(String(character.id), String(body.job ?? ""));
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
