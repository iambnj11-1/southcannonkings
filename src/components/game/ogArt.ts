/**
 * Portraits for the OGs. Drop `<og_key>.webp` (and `<og_key>-hurt.webp`) into `src/assets/ogs/` and they show up
 * on the Crew page on their own. Until a picture exists the page shows a silhouette, so nothing breaks.
 */
// @ts-ignore import.meta.glob is provided by the bundler
const files = import.meta.glob("../../assets/ogs/*.webp", { eager: true, import: "default" }) as Record<string, { src: string } | string>;

const byName = new Map<string, string>();
for (const [path, value] of Object.entries(files)) {
  const name = path.split("/").pop()?.replace(/\.webp$/, "");
  if (name) byName.set(name, typeof value === "string" ? value : value.src);
}

/** The portrait for an OG, or null when no picture has been added yet. A hurt OG falls back to the healthy one. */
export function ogPortrait(key: string, hurt: boolean): string | null {
  return (hurt ? byName.get(`${key}-hurt`) : null) ?? byName.get(key) ?? null;
}
