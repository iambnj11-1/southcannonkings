"use client";

import { WhipPanel } from "@/components/game/WhipPanel";
import { useToast } from "@/components/shared/useToast";
import type { Car } from "@/server/engine/car-math";

/** Your own cars: which one you drive, tuning, selling, and stealing a new one. The Chop Shop is its own page. */
export function PersonalGarage({
  cars,
  cash,
  energy,
  stealOdds,
  garage,
}: {
  cars: Car[];
  cash: number;
  energy: number;
  stealOdds: number;
  garage: number;
}) {
  const { toast, show } = useToast();

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Personal garage</h1>
        <p className="eyebrow">{cars.length} / {garage} spots</p>
      </div>
      <WhipPanel cars={cars} cash={cash} energy={energy} stealOdds={stealOdds} garage={garage} show={show} />
      {toast}
    </div>
  );
}
