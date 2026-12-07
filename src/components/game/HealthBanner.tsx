"use client";

import Link from "next/link";
import { LOW_HEALTH } from "@/server/catalog/health";

/** A warning under the top bar when one more bad night could kill you. */
export function HealthBanner({ health, maxHealth }: { health: number; maxHealth: number }) {
  if (health > LOW_HEALTH) return null;
  return (
    <div className="heat-banner lock" role="status">
      Health {health}/{maxHealth}. One bad raid could kill you. <Link href="/cannon-corner">Heal at the Clinic</Link> or rest at the Crib.
    </div>
  );
}
