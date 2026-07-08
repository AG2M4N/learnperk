import { redirect } from "next/navigation";

// The GVB host mock is the federated entry point — everyone lands there first.
// From there the "Learn & earn" button runs the one-time sign-on (if needed)
// and drops into the LearnPerk feed.
export default function Home() {
  redirect("/gvb");
}
