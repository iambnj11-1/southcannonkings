import { NextResponse } from "next/server";
import { env } from "cloudflare:workers";
import { getCharacter } from "@/server/db/characters";

interface ChopStatusDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
}

export async function GET() {
  const character = await getCharacter();
  if (!character) return NextResponse.json({ jobs: [] });

  const database = (env as unknown as { DB: ChopStatusDatabase }).DB;
  const jobs = await database
    .prepare(
      "SELECT id, vehicle_key, status, started_at, completes_at, estimated_payout, risk_snapshot FROM chop_jobs WHERE character_id = ? ORDER BY started_at DESC",
    )
    .bind(String(character.id))
    .all<Record<string, unknown>>();
  const facility = await database
    .prepare(
      "SELECT bay_level, tools_level, security_level, total_cars_chopped FROM chop_shops WHERE character_id = ?",
    )
    .bind(String(character.id))
    .first<Record<string, unknown>>();

  return NextResponse.json({ jobs: jobs.results, facility });
}
