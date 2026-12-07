import gangPicture from "@/assets/hub/splash-gang.webp";
import hqPicture from "@/assets/locations/south-cannon-hq.webp";
import eastsidePicture from "@/assets/locations/eastside-locos-turf.webp";
import loungePicture from "@/assets/locations/raven-sky-lounge.webp";
import armoryPicture from "@/assets/locations/armory.webp";
import chopPicture from "@/assets/locations/the-chop.webp";
import characterPicture from "@/assets/characters/marcus-king.webp";

/** The pictures behind the splash pages. Swap a file to change a page's picture. */
export const SPLASH_ART = {
  gang: gangPicture,
  hq: hqPicture,
  eastside: eastsidePicture,
  lounge: loungePicture,
  armory: armoryPicture,
  chop: chopPicture,
  character: characterPicture,
  // Placeholders until the jail and memorial pictures from ART_PROMPTS.md exist.
  lab: armoryPicture,
  jail: chopPicture,
  memorial: eastsidePicture,
} as const satisfies Record<string, { src: string }>;

export type SplashKey = keyof typeof SPLASH_ART;
