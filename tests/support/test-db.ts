import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { env } from "cloudflare:workers";

type Value = string | number | null;

/**
 * An in-memory SQLite database shaped like Cloudflare D1, built from the real
 * migrations. Batches run in a transaction, so atomic purchase logic is tested
 * against the same SQL that ships.
 */
export function createTestDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  const migrations = readdirSync("migrations").filter((file) => file.endsWith(".sql")).sort();
  for (const file of migrations) sqlite.exec(readFileSync(`migrations/${file}`, "utf8"));

  const statement = (sql: string, values: Value[]) => ({
    sql,
    values,
    async first<T>() {
      return (sqlite.prepare(sql).get(...values) as T | undefined) ?? null;
    },
    async all<T>() {
      return { results: sqlite.prepare(sql).all(...values) as T[] };
    },
    async run() {
      const result = sqlite.prepare(sql).run(...values);
      return { success: true, meta: { changes: Number(result.changes) } };
    },
  });

  // D1 runs one batch at a time; queue them so concurrent calls behave the same way.
  let queue: Promise<unknown> = Promise.resolve();

  const runBatch = async (statements: ReturnType<typeof statement>[]) => {
    sqlite.exec("BEGIN");
    try {
      const results = [];
      for (const item of statements) results.push(await item.run());
      sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  };

  const db = {
    prepare: (sql: string) => ({ bind: (...values: Value[]) => statement(sql, values) }),
    batch(statements: ReturnType<typeof statement>[]) {
      const next = queue.then(() => runBatch(statements));
      queue = next.catch(() => undefined);
      return next;
    },
  };

  env.DB = db;
  return { db, sqlite };
}

export function insertCharacter(sqlite: DatabaseSync, overrides: Record<string, Value> = {}) {
  const row: Record<string, Value> = {
    id: "c1",
    user_id: "local-player",
    name: "Tester",
    origin_archetype: "mechanic",
    avatar_config: "{}",
    last_synced_at: 0,
    created_at: 0,
    ...overrides,
  };
  const columns = Object.keys(row);
  sqlite
    .prepare(`INSERT INTO characters (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`)
    .run(...Object.values(row));
  return row.id as string;
}

export function readCharacter(sqlite: DatabaseSync, id = "c1") {
  return sqlite.prepare("SELECT * FROM characters WHERE id = ?").get(id) as Record<string, number | string | null>;
}
