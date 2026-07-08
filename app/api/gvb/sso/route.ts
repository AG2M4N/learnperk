import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// POST /api/gvb/sso — the "Continue with GVB" handshake.
//
// In a real integration GVB would hand LearnPerk a signed OIDC token identifying
// the rider; here the GVB mock sends the per-device rider identity ({ id, name }).
// We map that GVB klantnummer to a deterministic Supabase user (same id → same
// wallet, every time) so a rider is recognised after signing out, and different
// riders get different wallets. The first connect provisions the user (the DB
// trigger creates its profile row); every connect signs it in, setting the
// session cookie. Idempotent and safe to call repeatedly.
const SECRET = process.env.GVB_SSO_SECRET ?? "gvb-sso-demo-secret-9f2a3c";

function credsFor(rawId: unknown, rawName: unknown) {
  const klantnummer = String(rawId ?? "").replace(/\D/g, "").slice(0, 12) || "0000000";
  const name = String(rawName ?? "").trim().slice(0, 60) || `Commuter ${klantnummer.slice(-4)}`;
  return {
    klantnummer,
    name,
    email: `gvb-${klantnummer}@gvb.demo`,
    // Deterministic, not derivable from the id alone (needs the server secret).
    password: `${SECRET}:${klantnummer}`,
  };
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { email, password, name } = credsFor(body.id, body.name);
  const supabase = await createClient();

  // Fast path: identity already exists — just sign in (sets the cookie).
  let { error } = await supabase.auth.signInWithPassword({ email, password });

  // First connect for this rider: provision the identity, then sign in.
  if (error) {
    const admin = createAdminClient();
    const { error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, provider: "gvb" },
    });
    // Ignore "already registered" — a concurrent connect may have won the race.
    if (createError && !/already|exists|registered/i.test(createError.message)) {
      return Response.json({ ok: false, message: createError.message }, { status: 500 });
    }
    ({ error } = await supabase.auth.signInWithPassword({ email, password }));
  }

  if (error) {
    return Response.json({ ok: false, message: error.message }, { status: 401 });
  }
  return Response.json({ ok: true, name });
}
