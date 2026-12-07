import { redirect } from "next/navigation";

// Gear for sale is in the Workshop's Armory.
export default function GearPage() {
  redirect("/workshop/armory");
}
