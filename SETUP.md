# LearnPerk — backend setup (Supabase + Upstash)

Do these once. ~10 minutes. After this, the app has a real Postgres database,
real Redis cache, and real email/password login.

## 1. Supabase (Postgres + Auth)

1. Go to **https://supabase.com** → sign in → **New project**.
   - Name: `learnperk`
   - Database password: generate one and save it
   - Region: **EU (Frankfurt)** — closest to the Netherlands
2. Wait for it to finish provisioning (~2 min).
3. **Run the schema**: left sidebar → **SQL Editor** → **New query** →
   paste the entire contents of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   → **Run**. You should see "Success. No rows returned."
4. **Enable email/password login** (this is OFF by default on new projects):
   **Authentication → Sign In / Providers → Email** →
   - turn **ON** "Enable Email provider"
   - turn **OFF** "Confirm email" (so login works instantly while developing)
   - **Save**
5. **Grab the keys**: **Project Settings → API**. Copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` `secret` key → `SUPABASE_SERVICE_ROLE_KEY`

## 2. Upstash (Redis cache)

1. Go to **https://upstash.com** → sign in → **Create Database**.
   - Name: `learnperk`
   - Type: **Global** (or Regional → EU)
2. On the database page, scroll to **REST API** and copy:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

## 3. Wire it up locally

1. In the project root: `cp .env.example .env.local`
2. Paste all five values into `.env.local`. (It's gitignored — your secrets stay local.)
3. `npm run dev` → open http://localhost:3000

## 4. When deploying to Vercel

Add the same five variables under **Project → Settings → Environment Variables**.
That's all the deploy needs.

---

Once your `.env.local` is filled in, tell me — I'll wire the login screens, swap
the in-memory store for Postgres + Redis, plug in the YouTube player, and we
deploy.
