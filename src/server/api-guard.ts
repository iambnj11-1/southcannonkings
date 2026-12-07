import { NextResponse } from "next/server";

/**
 * Every action that spends or changes anything calls this right after loading the character. A dead character
 * can only read screens, see the Memorial and start a new life, so the server refuses the rest no matter what
 * the page shows. Returns the refusal to send back, or null when the request may go on.
 */
export function deadGuard(character: Record<string, unknown> | null) {
  if (character && character.status === "dead") {
    return NextResponse.json({ ok: false, reason: "You are dead." }, { status: 409 });
  }
  return null;
}
