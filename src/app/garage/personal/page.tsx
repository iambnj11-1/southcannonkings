import { redirect } from "next/navigation";

// Your personal garage is the Garage room itself: click the bike there.
export default function PersonalGaragePage() {
  redirect("/garage");
}
