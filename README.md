# Pomofree

> A calm, focused and fully customizable Pomodoro timer for study and deep work.

Pomofree is a local-first productivity timer with focus sessions, customizable break modes, task and category management, session history, notifications, sound profiles and optional cloud sign-in.

## Features

- Focus, short-break and long-break timer modes
- Stopwatch mode for open-ended focus periods
- Live and partial session tracking
- Editable session history
- Customizable focus categories with colors
- Task lists and a quick notes widget
- Custom timer durations and daily goals
- Light and dark themes
- Optional natural rain, forest and ocean sounds, plus fan and cafe ambience
- Calm gradient, sunset, forest, ocean and midnight backgrounds
- Organic and classic completion sounds
- Desktop notifications and vibration feedback
- Keyboard shortcuts
- Installable PWA support
- Optional Supabase username/password authentication and cloud session sync
- Local data reset with confirmation

## Tech stack

- React 19
- TypeScript
- Vite
- Supabase
- Lucide icons
- PWA service worker
- Electron desktop app

## Run locally

```bash
npm install
npm run dev
```

## Supabase and username/password sign-in

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local`.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Apply migrations in numeric order from `supabase/migrations/`.
5. Enable Email in Supabase Auth. It is used internally for the username/password implementation.
6. Disable email confirmation for username-only registration.
7. Apply all RLS, username and account-deletion migrations.
8. Never add a Supabase `service_role` key to an environment file used by Vite.

For GitHub Pages deployment:

1. Open repository **Settings → Secrets and variables → Actions**.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as repository secrets.
3. Push to `main` or run the Pages workflow manually.
4. Use the public Supabase URL and publishable/anon key only. Never add a service-role key.

The timer continues to work locally without Supabase credentials.

## Privacy

The English privacy policy is available in [PRIVACY_POLICY.md](PRIVACY_POLICY.md) and at `/pomofree/privacy.html` on deployments.

## Commands

- `npm run dev` - start the development server
- `npm run build` - type-check and create the production build
- `npm run lint` - run lint checks
- `npm run preview` - preview the production build
- `npm run electron:dev` - run the desktop app in development mode
- `npm run electron:start` - build and run the desktop app
- `npm run dist:linux` - package Linux AppImage and DEB builds
- `npm run dist:win` - package a Windows NSIS installer
- `npm run dist:mac` - package a macOS DMG
- `npm run dist:desktop` - package Linux, Windows and macOS builds

## License

Pomofree is licensed under the [Pomofree Non-Commercial Open Source License](LICENSE).
Non-commercial use is permitted. Commercial use requires prior written permission.
