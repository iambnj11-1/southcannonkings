import { env } from "cloudflare:workers";

export const ITEM_NAMES: Record<string, string> = {
  cleaning_parts: "Cleaning Parts",
};

interface ItemsDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
}

/** Loose items the character carries, one line per kind. */
export async function getItems(characterId: string) {
  const { results } = await (env as unknown as { DB: ItemsDatabase }).DB
    .prepare("SELECT item_key, SUM(quantity) AS quantity FROM inventory_items WHERE character_id = ? GROUP BY item_key HAVING SUM(quantity) > 0")
    .bind(characterId)
    .all<{ item_key: string; quantity: number }>();
  return results.map((row) => ({ key: row.item_key, name: ITEM_NAMES[row.item_key] ?? row.item_key, quantity: Number(row.quantity) }));
}
