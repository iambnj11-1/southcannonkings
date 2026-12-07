import { redirect } from "next/navigation";

// Items are part of the Loadout now.
export default function ItemsPage() {
  redirect("/crib/loadout");
}
