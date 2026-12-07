import { describe, expect, it } from "vitest";
import { deadGuard } from "@/server/api-guard";

describe("deadGuard", () => {
  it("lets a missing or living character through", () => {
    expect(deadGuard(null)).toBeNull();
    expect(deadGuard({ status: "active" })).toBeNull();
    expect(deadGuard({ status: "jail" })).toBeNull();
  });

  it("refuses a dead character with a 409 and a reason", async () => {
    const refusal = deadGuard({ status: "dead" });
    expect(refusal?.status).toBe(409);
    expect(await refusal?.json()).toEqual({ ok: false, reason: "You are dead." });
  });
});
