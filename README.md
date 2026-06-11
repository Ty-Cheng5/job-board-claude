# InternBoard (jobright-clone)

A full-stack, self-updating internship board for CS students. It tracks live
internship listings and lets you filter by **recruiting cycle** and **role
track**:

- **Cycles** — 🍂 Fall / Winter (off-season co-ops) vs 🌱 Spring / Summer (the
  classic summer cycle), with per-term filters like "Summer 2026" or
  "Fall 2026".
- **Tracks** — **SWE**, **Embedded** (firmware, FPGA, RTOS, kernel,
  hardware-adjacent), and **CS Research** (research scientist / applied
  scientist / PhD-track), classified automatically from each listing's title
  and source category.

## How it stays up to date

The Express server pulls the [SimplifyJobs community internship dataset](https://github.com/SimplifyJobs/Summer2026-Internships)
(~17k listings, updated upstream many times a day) **every 15 minutes**,
re-classifies everything, and persists it to `server/data/jobs.json` so
restarts are warm. The React client polls the server once a minute and
auto-refreshes the board (with a toast) whenever new data lands. There's also
a manual "↻ Refresh now" button.

## Stack

| Layer    | Tech                                              |
| -------- | ------------------------------------------------- |
| Backend  | Node.js + Express, background refresher, JSON API |
| Frontend | React 18 + Vite, dark UI, no CSS framework        |
| Storage  | JSON file cache (zero native deps)                |

## Running it

> Run these **inside WSL** (Ubuntu), not from Windows — the project lives on
> the WSL filesystem and Windows Node tooling breaks on `\\wsl.localhost`
> UNC paths. Node 20 is available via nvm in the WSL home directory.

```bash
npm install        # root tooling (concurrently)
npm run setup      # installs server/ and client/ deps

npm run dev        # dev mode: API on :4000, Vite UI on :5173 (proxied)
```

Production:

```bash
npm run build      # builds client/dist
npm start          # Express serves the API + built UI on :4000
```

## API

| Endpoint            | Description                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `GET /api/jobs`     | Filtered listings. Params: `cycle` (`fall_winter`\|`spring_summer`), `category` (`swe`\|`embedded`\|`research`), `term` (e.g. `Summer 2026`), `q` (search), `includeInactive`, `offset`, `limit` |
| `GET /api/meta`     | Last-refresh time, data version, counts per cycle/category, available terms                                     |
| `POST /api/refresh` | Force an immediate re-fetch from the source                                                                     |

## Tuning classification

Keyword rules live in [server/refresh.js](server/refresh.js) (`EMBEDDED_RE`,
`RESEARCH_RE`, `SWE_TITLE_RE`). Adjust them and restart — the next refresh
re-classifies everything.
# job-board-claude
