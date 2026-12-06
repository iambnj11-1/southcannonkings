import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";

type D1DatabaseLike = Parameters<typeof drizzle>[0];

export function getDb() {
  const database = (env as unknown as { DB: D1DatabaseLike }).DB;
  return drizzle(database);
}
