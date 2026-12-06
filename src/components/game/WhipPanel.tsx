"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STEAL_ENERGY_COST, TUNE_PARTS, findCar } from "@/server/catalog/cars";
import { carBonuses, saleValue, tuneCost, type Car } from "@/server/engine/car-math";

export function WhipPanel({
  cars,
  cash,
  energy,
  stealOdds,
  garage,
  show,
}: {
  cars: Car[];
  cash: number;
  energy: number;
  stealOdds: number;
  garage: number;
  show: (text: string) => void;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(cars.find((car) => car.isActive)?.id ?? cars[0]?.id);
  const [busy, setBusy] = useState(false);
  const selected = cars.find((car) => car.id === selectedId) ?? cars[0];
  const model = selected ? findCar(selected.modelKey) : undefined;
  const bonuses = carBonuses(selected, model);
  const full = cars.length >= garage;

  async function act(body: Record<string, unknown>, success: (result: Record<string, any>) => string) {
    setBusy(true);
    const response = await fetch("/api/garage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    show(result.ok ? success(result) : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <>
      <div className="slot-row" role="tablist" aria-label="Garage">
        {Array.from({ length: garage }, (_, index) => {
          const car = cars[index];
          const info = car ? findCar(car.modelKey) : undefined;
          return (
            <button
              key={car?.id ?? `empty-${index}`}
              type="button"
              role="tab"
              disabled={!car}
              aria-selected={car?.id === selected?.id}
              className={car ? "slot filled" : "slot"}
              onClick={() => car && setSelectedId(car.id)}
            >
              <strong>{info ? info.name.replace("Old-School ", "") : "Empty"}</strong>
              <small>{car ? (car.isActive ? "Driving" : `${car.condition}% cond.`) : "Open spot"}</small>
            </button>
          );
        })}
      </div>

      {selected && model && (
        <article className="card">
          <div className="card-row">
            <div>
              <h3>{model.name}</h3>
              <div className="chips">
                <span><b>{selected.condition}%</b> condition</span>
                <span><b>+{bonuses.jobSuccess}%</b> jobs</span>
              </div>
            </div>
            <div className="car-actions">
              <button
                className="secondary-button compact"
                type="button"
                disabled={busy || selected.isActive}
                onClick={() => act({ action: "drive", carId: selected.id }, (result) => `Now driving the ${result.name}.`)}
              >
                {selected.isActive ? "Driving" : "Drive"}
              </button>
              <button
                className="secondary-button compact"
                type="button"
                disabled={busy || cars.length <= 1}
                onClick={() => act({ action: "sell", carId: selected.id }, (result) => `Sold the ${result.name} for $${result.value.toLocaleString()}.`)}
              >
                Sell ${saleValue(model, selected).toLocaleString()}
              </button>
            </div>
          </div>
          {model.maxTune === 0 ? (
            <p className="screen-note">Stock ride. Steal or buy a real car to tune it.</p>
          ) : (
          <div className="tune-grid">
            {TUNE_PARTS.map(({ part, label, effect }) => {
              const level = selected[part];
              const maxed = level >= model.maxTune;
              const cost = maxed ? 0 : tuneCost(model, level + 1);
              return (
                <button
                  key={part}
                  type="button"
                  className="tune"
                  disabled={busy || maxed || cash < cost}
                  onClick={() => act({ action: "tune", carId: selected.id, part }, (result) => `${result.label} upgraded to ${result.level}.`)}
                >
                  <strong>{label} {level}/{model.maxTune}</strong>
                  <small>{effect}</small>
                  <em>{maxed ? "Maxed" : `$${cost.toLocaleString()}`}</em>
                </button>
              );
            })}
          </div>
          )}
        </article>
      )}

      <article className="row-card">
        <div>
          <h3>Steal a car</h3>
          <div className="chips">
            <span><b>{STEAL_ENERGY_COST}</b> Energy</span>
            <span><b>{stealOdds}%</b> success</span>
            <span className="heat">Heat</span>
          </div>
        </div>
        <button
          className="primary-button compact"
          type="button"
          disabled={busy || full || energy < STEAL_ENERGY_COST}
          onClick={() =>
            act({ action: "steal" }, (result) =>
              result.succeeded ? `Got a ${result.car.name} (${result.car.condition}% condition).` : "The job went bad. No car.",
            )
          }
        >
          {full ? "Garage full" : "Steal"}
        </button>
      </article>
    </>
  );
}
