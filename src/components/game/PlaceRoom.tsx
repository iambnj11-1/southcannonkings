"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { PLACE_ART } from "@/components/game/placeArt";
import { RoomTabs } from "@/components/game/RoomTabs";
import type { Place } from "@/server/catalog/places";

/**
 * A simple page for a place on the hub: the full picture, a few words about it, and a button or two to
 * the screen it stands for. `fact` is one live number for the place, when it has one.
 */
export function PlaceRoom({ place, fact }: { place: Place; fact: string | null }) {
  const art = PLACE_ART[place.key];

  return (
    <div className="home-hub room-view">
      <div className="hub-stage" style={{ "--ratio": place.image.width / place.image.height } as CSSProperties}>
        <div className="hub-ambient" aria-hidden="true" style={{ backgroundImage: `url(${art.src})` }} />
        <div className="hub-scene">
          <img className="hub-art" src={art.src} width={place.image.width} height={place.image.height} alt={`${place.title}.`} />
          <RoomTabs active={null} />

          <article className="place-card">
            <p className="eyebrow">{place.where}</p>
            <h1>{place.title}</h1>
            <p>{place.blurb}</p>
            {fact && <p className="place-fact">{fact}</p>}
            <div className="place-actions">
              {place.actions.map((action, index) => (
                <Link key={action.href} className={index === 0 ? "btn-link solid" : "btn-link"} href={action.href}>
                  {action.label}
                </Link>
              ))}
              <Link className="btn-link" href="/city">Back to HQ</Link>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
