import { redirect } from "next/navigation";

// Properties now live on the Turf tab.
export default function EmpirePage() {
  redirect("/turf");
}
