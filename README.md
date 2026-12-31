# Route Select (ルート選択)

A web app for browsing [VNDB](https://vndb.org/) and managing your visual novel list, presented through visual-novel interface grammar: title screens, textboxes with nameplates, typewriter text, choice ribbons, a quick menu, a save/load list screen, CG galleries, character select, and a route flowchart.

## Features

- **Full VNDB read coverage**: Home shelves (new releases, hidden gems, top rated, random quote), unified search with VN filters, and dedicated pages for VNs (`/v/:id`), characters (`/c/:id`), staff (`/s/:id`), producers (`/p/:id`), tags (`/g/:id`), traits (`/i/:id`), and releases (`/r/:id`).
- **A title screen that follows your clock and season**: One drawn scene (`src/scene/`) is shared by Home, New Game, endings and dead ends.
- **Personal list management** (`/list`): View and edit labels (built-in and custom), votes (1–10), notes, and started/finished dates using your VNDB API token. Edits use draft + diff-only `PATCH` requests so untouched fields are never wiped, and removal requires a two-step confirmation.
- **Discovery games** (`/discover`):
  - **New Game** (`/discover/route`): A five-choice guided route hosted by Yuzu that translates your answers into VNDB filters and awards a named ending. Every answer also repaints the scene: mood sets the weather, length the time of day, era the skyline and fame the lit windows. Auto, Skip, Log and Back work as in a VN.
  - **Free Time** (`/discover/free`): Wander from a random quote or any entity across related characters, staff, developers, tags, and traits with an interactive SVG route flowchart.
  - **Random VN**: Roll the database with optional filters (screenshots, minimum votes, released).
  - **Endings gallery**: Tracks unlocked endings locally in `localStorage`.
- **Safe rendering & content controls**: Safe BBCode-to-React renderer (no `dangerouslySetInnerHTML`), spoiler-level filtering, and per-image sexual/violence visibility policies.
- **Backlog & quick menu**: Bottom quick menu on every page (`HOME`, `SEARCH`, `LOAD`, `DISCOVER`, `LOG`, `CONFIG`), `/` keyboard shortcut to jump to search, and local visit history.

## Local development

```bash
npm install
npm run dev
```

The Vite dev server proxies `/api/kana/*` to `https://api.vndb.org/kana/*` (see [`vite.config.ts`](vite.config.ts)), so all API requests stay same-origin during development.

### Scripts

- `npm run dev` — start the development server
- `npm run build` — typecheck and build for production into `dist/`
- `npm run preview` — preview the production build locally
- `npm run typecheck` — run TypeScript (`tsc --noEmit`)
- `npm run lint` — run ESLint
- `npm test` — run the Vitest test suite

## Deploying to Vercel

[`vercel.json`](vercel.json) rewrites `/api/kana/:path*` to `https://api.vndb.org/kana/:path*` and falls back all other routes to `/index.html` for client-side routing.

> **Rate-limit caveat**: Because the Vercel rewrite proxies requests through Vercel's infrastructure rather than each visitor's IP, all visitors on a deployment likely share VNDB's per-IP rate limit (200 requests / 5 min and 1 s server time / min). Route Select caches responses aggressively in the browser (`localStorage`), queues requests (max 2 in flight, soft cap 180 / 5 min per tab), and backs off automatically on HTTP 429. For a wide public deployment, consider replacing the plain rewrite with a server-side caching proxy for unauthenticated public queries (while passing token-bearing requests through uncached and unlogged).

## Getting a VNDB API token

1. Sign in at [vndb.org](https://vndb.org/) and open [vndb.org/u/tokens](https://vndb.org/u/tokens).
2. Create a token with **`listread`** (to view your list) and optionally **`listwrite`** (to edit entries).
3. Open **Config** (`/config`) in Route Select, paste your token, and click **Connect**.
   - With **Remember on this device** enabled, the token is stored in `localStorage`; otherwise it is stored in `sessionStorage` and your list is kept out of the on-disk cache. Disconnecting removes both.
   - The token is sent only in the `Authorization: Token <token>` header to `/api/kana/*` — never to any third-party service.

Custom labels cannot be created through the VNDB Kana API; use the **+ new label** link on `/list` to manage them on VNDB.

## Content & spoiler defaults

You can adjust these anytime in **Config** (`/config`):

- **Image filters**:
  - **Show** if `sexual < 0.5` and `violence < 1.0`
  - **Blur** (with click-to-reveal veil) if `sexual < 1.5` and `violence < 1.5`
  - **Hide** (locked veil, no image request made) otherwise
  - Hero/title backgrounds only ever use images with policy **Show**.
- **Spoilers**: Default level is `0` (hide major spoilers, blur minor spoilers in tag/trait chips). Levels `1` (minor) and `2` (major) reveal more.
- **Reading & motion**: Text speed (`slow`, `normal`, `fast`, `instant`) and a **Reduce motion** toggle. Both the Config toggle and the OS `prefers-reduced-motion: reduce` setting disable weather, the passing train, typewriter animation, cover tilt, and transitions.
