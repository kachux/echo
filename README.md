# ECHO — Open World 3D Adventure Game

**Tagline:** *Some secrets never disappear.*  
**Setting:** Year 2026 — Meridian City, Harbor Village, Whisper Forest, Silver Bridge, Mirror Lake, Abandoned Facility, Iron Ridge, Hidden Echo Vault, and Memory Overlook.

---

## Features Built

- **Fullscreen Mobile-First 3D Experience:** `100vw` × `100dvh` (`100vh` fallback), safe-area insets, zero page scroll, first-interaction **START GAME** fullscreen gate with graceful fallback.
- **3D Opening Cinematic:** Smooth animated camera sweep across the 2026 world introducing Kael, Lyra, Darius, Nox, and Ragnar, title reveal, loading progress bar, Skip Intro, and Replay Intro option.
- **Official Kael Vareth Branding:** Unified SVG character emblem used as main logo, browser favicon, PWA icon, loading-screen icon, profile icon, and menu branding (`/kael-icon.svg`).
- **5 Original 3D Characters:** Articulated procedural models with expressive blinking eyes, mood-driven eyebrows/mouths, unique outfits/hair/abilities, idle/walk/run/sprint/jump/land/interact/ability/victory-dance animations:
  - **Kael Vareth (19)** — Aether Pulse, Energy Dash, Protective Aura, Ancient Sense
  - **Lyra Elwyn (18)** — Nature Energy
  - **Darius Thorne (24)** — Earth Shield
  - **Nox Valerian (22)** — Arcane Energy
  - **Ragnar Voss (48)** — Ancient Aether Mastery
- **Three Fully Functional Game Modes:**
  1. **Story Mode:** One continuous open-world mystery (no chapters!) with simple English emotional dialogue, choices, gradual revelations, betrayal, a connected final twist, and climax.
  2. **Multiplayer Mode:** Real online multiplayer powered by **Socket.IO + PostgreSQL**. Account creation, public/private rooms, room codes & shareable `?room=CODE` invite links, friends & invites, real-time position/animation/ability sync, squad chat, and synchronized party mission-completion celebrations.
  3. **Offline Mode:** Service worker asset caching (`public/sw.js`), IndexedDB local save & offline mission queue, and safe deduplicated offline→online reward synchronization when reconnecting.
- **Interactive Maps (All Modes):** Live radar minimap + zoomable full-screen World Map showing player position, discovered/locked sites, active mission targets, and online party members.
- **Mission Completion Celebration:** Animated center **MISSION COMPLETED** glowing seal, reward badges, fanfare music, VFX bursts/rings, and Kael's live 3D victory dance.
- **Mobile & Desktop Controls:** Transparent 360° virtual joystick, right-side camera touch pad, customizable joystick/button scale & left-handed layout, plus full keyboard/mouse (`WASD`, `Space`, `Shift`, `E`, `Q`, `R`, `F`, `V`, `M`, `Esc`).
- **PostgreSQL + Prisma Backend:** 11 mapped tables (`users`, `player_profiles`, `characters`, `player_progress`, `missions`, `mission_progress`, `inventory`, `friends`, `multiplayer_rooms`, `multiplayer_room_members`, `game_settings`), bcrypt password hashing, JWT authentication, Zod validation, and REST APIs.

---

## Project Location

Due to low free disk space on `C:`, ECHO and its portable Node.js/PostgreSQL toolchain are installed on `D:`:
- Project: `D:\echo`
- Portable Node.js LTS: `D:\echo-tools\nodejs`
- Portable PostgreSQL 17: `D:\echo-tools\pgsql` (data cluster: `D:\echo-tools\pgdata`)
- npm cache / temp: `D:\echo-tools\npm-cache` / `D:\echo-tools\tmp`

---

## Running Locally (PowerShell)

```powershell
$env:PATH = "D:\echo-tools\nodejs;D:\echo-tools\pgsql\bin;$env:PATH"
$env:NPM_CONFIG_CACHE = "D:\echo-tools\npm-cache"
$env:TMP = "D:\echo-tools\tmp"
$env:TEMP = "D:\echo-tools\tmp"

# 1. Start PostgreSQL (if not already running)
& "D:\echo-tools\pgsql\bin\pg_ctl.exe" -D "D:\echo-tools\pgdata" -l "D:\echo-tools\pg.log" start

# 2. Push schema & seed characters + missions
cd D:\echo\server
npx.cmd prisma db push
npm.cmd run db:seed

# 3. Build production client & server
cd D:\echo
npm.cmd run build

# 4. Run full-stack server (API + Socket.IO + built client on http://localhost:4000)
npm.cmd run start
```

Or run development mode with hot reload:
- Backend: `npm.cmd run dev:server` (port `4000`)
- Frontend: `npm.cmd run dev:client` (port `5173`, proxies `/api` & `/socket.io`)

To run `.ps1` scripts on restricted PowerShell policies:
```powershell
powershell -ExecutionPolicy Bypass -File D:\echo\scripts\start-db.ps1
```

---

## Database & Environment Variables

See [`.env.example`](.env.example).

| Variable | Description |
| --- | --- |
| `PORT` | Backend HTTP + Socket.IO port (default `4000`) |
| `DATABASE_URL` | PostgreSQL connection string (`postgresql://user:pass@host:5432/echo_db?schema=public`) |
| `JWT_SECRET` | Strong random signing secret for session tokens |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `7d`) |
| `CLIENT_ORIGINS` | Allowed frontend origins |

---

## API Overview

- `GET /api/health` — Live PostgreSQL health check
- `POST /api/auth/register` / `POST /api/auth/login` / `POST /api/auth/logout` / `GET /api/auth/me`
- `GET /api/characters` — Seeded 5 characters
- `GET/PUT /api/profile` & `GET/PUT /api/settings`
- `GET/PUT /api/progress` & `POST /api/progress/sync` (deduplicated offline sync)
- `GET /api/missions` / `GET /api/missions/me` / `POST /api/missions/:key/start` / `POST /api/missions/:key/complete`
- `GET/POST /api/inventory`
- `GET /api/friends` / `POST /api/friends/request` / `POST /api/friends/:id/accept` / `DELETE /api/friends/:id`
- `GET /api/rooms/public` / `POST /api/rooms` / `POST /api/rooms/join/:code` / `POST /api/rooms/:code/leave`

### Real-Time Socket.IO Events
- `room:join`, `room:joined`, `room:playerJoined`, `room:playerLeft`, `room:leave`
- `player:move`, `player:state`, `player:ability`
- `chat:message`
- `mission:complete`, `mission:celebrate`, `mission:select`, `mission:changed`
- `friend:invite`, `friend:invited`, `presence:online`
