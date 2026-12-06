import { redirect } from "next/navigation";

// Gear now lives in the Inventory tab.
export default function GearPage() {
  redirect("/inventory");
}
