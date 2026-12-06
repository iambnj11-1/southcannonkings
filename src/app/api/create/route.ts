import { NextRequest, NextResponse } from "next/server";
import { ARCHETYPES, type ArchetypeKey } from "@/server/catalog/archetypes";
import { createCharacter } from "@/server/db/characters";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  const archetype = body.archetype as ArchetypeKey;
  const archetypeRecord = ARCHETYPES.find((entry) => entry.key === archetype);

  if (name.length < 2 || name.length > 24) {
    return NextResponse.json({ ok: false, reason: "Name must be between 2 and 24 characters." }, { status: 400 });
  }
  if (!archetypeRecord) {
    return NextResponse.json({ ok: false, reason: "Choose a valid archetype." }, { status: 400 });
  }

  const avatarConfig = {
    skinTone: typeof body.skinTone === "string" ? body.skinTone : "deep",
    hairstyle: typeof body.hairstyle === "string" ? body.hairstyle : "fade",
    facialHair: typeof body.facialHair === "string" ? body.facialHair : "clean",
    outfit: typeof body.outfit === "string" ? body.outfit : "black-tee",
  };

  const result = await createCharacter({
    name,
    nickname: typeof body.nickname === "string" ? body.nickname.trim() || undefined : undefined,
    archetype,
    avatarConfig,
    attributes: archetypeRecord.attributes,
  });

  return NextResponse.json(result, { status: result.ok ? 201 : 409 });
}
