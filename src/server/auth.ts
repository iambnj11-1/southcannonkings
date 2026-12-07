import { env } from "cloudflare:workers";
import { headers } from "next/headers";

/** The one shared player used when no one is signed in (local development and tests). */
export const LOCAL_USER_ID = "local-player";

/**
 * Who is playing. Cloudflare Access puts the signed-in person's email on every request that reaches the
 * Worker, so each email gets its own character. With no Access header (local development) everyone is the
 * local player. The page is only reachable through Access, so the header cannot be set by an outsider.
 */
export async function currentUserId(): Promise<string> {
  try {
    const email = (await headers()).get("cf-access-authenticated-user-email");
    if (email && email.trim()) return `access:${email.trim().toLowerCase()}`;
  } catch {
    // Outside a request (tests, scripts): fall through to the local player.
  }
  return LOCAL_USER_ID;
}

/**
 * Before accounts existed there was one character, owned by the local player. The first signed-in person adopts
 * it, unless `OWNER_EMAIL` is set, in which case only that email can. Returns true when this user may adopt it.
 */
export function mayAdoptLocalCharacter(userId: string): boolean {
  if (userId === LOCAL_USER_ID) return false;
  const owner = String((env as unknown as { OWNER_EMAIL?: string }).OWNER_EMAIL ?? "").trim().toLowerCase();
  return !owner || userId === `access:${owner}`;
}
