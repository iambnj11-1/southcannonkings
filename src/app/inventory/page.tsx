import { redirect } from "next/navigation";

// Inventory was split up: what you own is in the Crib's Loadout and Items, what is for sale is in the
// Workshop's Armory, and the cars are in the Garage. Old links land on the matching page.
export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  const requested = Array.isArray(tab) ? tab[0] : tab;
  if (requested === "gear") redirect("/workshop/armory");
  if (requested === "whip") redirect("/garage/personal");
  if (requested === "items") redirect("/crib/items");
  redirect("/crib/loadout");
}
