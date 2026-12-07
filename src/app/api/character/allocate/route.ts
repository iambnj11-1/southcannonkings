import { NextRequest, NextResponse } from "next/server";
import { env } from "cloudflare:workers";
import { getCharacter } from "@/server/db/characters";
import { deadGuard } from "@/server/api-guard";

const ALLOWED_ATTRIBUTES = new Set([
  "strength",
  "dexterity",
  "endurance",
  "intelligence",
  "charisma",
  "street_smarts",
]);

interface AllocationDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const attribute = String(body.attribute ?? "");
  if (!ALLOWED_ATTRIBUTES.has(attribute)) {
    return NextResponse.json({ ok: false, reason: "Choose a valid attribute." }, { status: 400 });
  }

  const character = await getCharacter();
  const dead = deadGuard(character);
  if (dead) return dead;
  if (!character) return NextResponse.json({ ok: false, reason: "Create a character first." }, { status: 404 });
  if (Number(character.unspent_skill_points) < 1) {
    return NextResponse.json({ ok: false, reason: "No skill points are available." }, { status: 409 });
  }

  const database = (env as unknown as { DB: AllocationDatabase }).DB;
  const update = database
    .prepare(
      `UPDATE characters SET unspent_skill_points = unspent_skill_points - 1, ${attribute} = ${attribute} + 1 WHERE id = ? AND unspent_skill_points >= 1`,
    )
    .bind(String(character.id));
  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'progression', ?, 0, 0, ?)",
    )
    .bind(
      crypto.randomUUID(),
      String(character.id),
      `Allocated 1 skill point to ${attribute.replace("_", " ")}.`,
      Date.now(),
    );

  const result = await database.batch<{ meta: { changes: number }; success: boolean }>([update, log]);
  if (!result[0]?.success || result[0].meta.changes !== 1) {
    return NextResponse.json({ ok: false, reason: "The skill point could not be committed." }, { status: 409 });
  }

  return NextResponse.json({ ok: true, attribute });
}
