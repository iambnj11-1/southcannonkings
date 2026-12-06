import { NextResponse } from "next/server";
import { env } from "cloudflare:workers";
import { getCharacter } from "@/server/db/characters";

interface ActivityDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
}

export async function GET() {
  const character = await getCharacter();
  if (!character) return NextResponse.json({ logs: [] });

  const database = (env as unknown as { DB: ActivityDatabase }).DB;
  const logs = await database
    .prepare(
      "SELECT id, category, summary, cash_delta, xp_delta, created_at FROM activity_logs WHERE character_id = ? ORDER BY created_at DESC LIMIT 20",
    )
    .bind(String(character.id))
    .all<Record<string, unknown>>();
  return NextResponse.json({ logs: logs.results });
}
