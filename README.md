# Pomofree

Pomofree is a minimalist, installable Pomodoro timer built with React, TypeScript and Vite.

## Run locally

```bash
npm install
npm run dev
```

## Supabase and Google sign-in

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local`.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Apply `supabase/migrations/20261218101500_create_pomodoro_sessions.sql`.
5. Enable Google in Supabase Auth and add the local or production redirect URL.

The timer continues to work locally without Supabase credentials.

## Commands

- `npm run dev` - start the development server
- `npm run build` - type-check and create the production build
- `npm run lint` - run lint checks
- `npm run preview` - preview the production build
