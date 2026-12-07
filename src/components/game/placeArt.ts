import hqPage from "@/assets/locations/south-cannon-hq.webp";
import eastsidePage from "@/assets/locations/eastside-locos-turf.webp";
import airfieldPage from "@/assets/locations/private-airfield.webp";
import loungePage from "@/assets/locations/raven-sky-lounge.webp";
import chopPage from "@/assets/locations/the-chop.webp";
import armoryPage from "@/assets/locations/armory.webp";
import gymPage from "@/assets/locations/gym.webp";
import heatPage from "@/assets/hub/room-heat.webp";
import hqThumb from "@/assets/hub/thumbs/hq.webp";
import eastsideThumb from "@/assets/hub/thumbs/eastside.webp";
import airfieldThumb from "@/assets/hub/thumbs/airfield.webp";
import loungeThumb from "@/assets/hub/thumbs/lounge.webp";
import chopThumb from "@/assets/hub/thumbs/chop.webp";
import cribThumb from "@/assets/hub/thumbs/crib.webp";
import garageThumb from "@/assets/hub/thumbs/garage.webp";
import armoryThumb from "@/assets/hub/thumbs/armory.webp";
import gymThumb from "@/assets/hub/thumbs/gym.webp";
import heatThumb from "@/assets/hub/thumbs/heat.webp";
import type { GridKey } from "@/server/catalog/hub";
import type { PlaceKey } from "@/server/catalog/places";

/** Small pictures for the hub grid. The pages use the full pictures below. */
export const GRID_THUMBS: Record<GridKey, { src: string }> = {
  hq: hqThumb,
  eastside: eastsideThumb,
  airfield: airfieldThumb,
  lounge: loungeThumb,
  chop: chopThumb,
  crib: cribThumb,
  garage: garageThumb,
  armory: armoryThumb,
  gym: gymThumb,
  heat: heatThumb,
};

/** The full picture behind each place page. */
export const PLACE_ART: Record<PlaceKey, { src: string }> = {
  hq: hqPage,
  eastside: eastsidePage,
  airfield: airfieldPage,
  lounge: loungePage,
  chop: chopPage,
  armory: armoryPage,
  gym: gymPage,
  heat: heatPage,
};
