import "server-only";
import { createClient } from "./supabase/server";

// Returns the authenticated user (or null) for a Server Component / Route Handler.
export async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}
