import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let email: string | null = null;
vi.mock("next/headers", () => ({
  headers: async () => ({ get: (name: string) => (name === "cf-access-authenticated-user-email" ? email : null) }),
}));

import { currentUserId, mayAdoptLocalCharacter } from "@/server/auth";
import { createCharacter, getCharacter } from "@/server/db/characters";
import { startNewLife } from "@/server/engine/lifecycle";
import { createTestDb, insertCharacter } from "./support/test-db";

const attributes = { strength: 5, dexterity: 5, endurance: 5, intelligence: 5, charisma: 5, streetSmarts: 5 };
const make = (name: string) =>
  createCharacter({ name, archetype: "mechanic", avatarConfig: { skinTone: "a", hairstyle: "b", facialHair: "c", outfit: "d" }, attributes });

beforeEach(() => {
  email = null;
  delete (env as unknown as Record<string, unknown>).OWNER_EMAIL;
});
afterEach(() => {
  email = null;
  delete (env as unknown as Record<string, unknown>).OWNER_EMAIL;
});

describe("who is playing", () => {
  it("is the local player without Access, and the signed-in email with it", async () => {
    expect(await currentUserId()).toBe("local-player");
    email = " Mama@Example.com ";
    expect(await currentUserId()).toBe("access:mama@example.com");
  });

  it("only the owner may adopt the old character when OWNER_EMAIL is set", () => {
    expect(mayAdoptLocalCharacter("local-player")).toBe(false);
    expect(mayAdoptLocalCharacter("access:anyone@example.com")).toBe(true);
    (env as unknown as Record<string, unknown>).OWNER_EMAIL = "Boss@Example.com";
    expect(mayAdoptLocalCharacter("access:boss@example.com")).toBe(true);
    expect(mayAdoptLocalCharacter("access:anyone@example.com")).toBe(false);
  });
});

describe("one character per person", () => {
  it("gives each email its own character", async () => {
    createTestDb();
    email = "a@example.com";
    expect((await make("Alpha")).ok).toBe(true);
    email = "b@example.com";
    expect(await getCharacter()).toBeNull();
    expect((await make("Bravo")).ok).toBe(true);

    expect((await getCharacter())?.name).toBe("Bravo");
    email = "a@example.com";
    expect((await getCharacter())?.name).toBe("Alpha");
  });

  it("the first signed-in person adopts the character that existed before accounts", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { name: "Veteran" });
    email = "owner@example.com";
    expect((await getCharacter())?.name).toBe("Veteran");
    email = "guest@example.com";
    expect(await getCharacter()).toBeNull();
  });

  it("with OWNER_EMAIL set, a guest cannot take the old character", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { name: "Veteran" });
    (env as unknown as Record<string, unknown>).OWNER_EMAIL = "owner@example.com";
    email = "guest@example.com";
    expect(await getCharacter()).toBeNull();
    email = "owner@example.com";
    expect((await getCharacter())?.name).toBe("Veteran");
  });

  it("a new life frees only your own slot", async () => {
    const { sqlite } = createTestDb();
    email = "a@example.com";
    await make("Alpha");
    email = "b@example.com";
    await make("Bravo");

    email = "a@example.com";
    const alpha = await getCharacter();
    sqlite.prepare("UPDATE characters SET status = 'dead', health = 0 WHERE id = ?").run(String(alpha?.id));
    expect((await startNewLife(String(alpha?.id))).ok).toBe(true);
    expect(await getCharacter()).toBeNull();
    email = "b@example.com";
    expect((await getCharacter())?.name).toBe("Bravo");
  });
});
