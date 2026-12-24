# Lofi Desk

A cozy focus dashboard for the browser: a Pomodoro timer, a task list, a player for your own music,
YouTube streams, color themes and an animated rainy city scene.

**Open it: https://bwhaa.github.io/lofi-desk/**

![Lofi Desk with the timer running over a rainy city](public/preview.png)

- No account, ads or analytics. Tasks, settings, music and backgrounds stay in your browser
  (localStorage and IndexedDB) and are never uploaded.
- YouTube is only contacted after you press play. Its script is never loaded into the page; the player runs in
  its own frame and is controlled with messages.
- TypeScript in strict mode, no framework, no runtime dependencies.

It started as a Windows desktop app (Electron). Current status: [memory-bank/status.md](memory-bank/status.md) (in Thai).

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run check` | Type check, tests and production build |
| `npm test` | Tests only |
| `npm run preview` | Serves the production build on http://localhost:4173 |

## Structure

```
index.html        Page markup and Content-Security-Policy
src/
  main.ts         Loads the styles and every module
  timer.ts        Pomodoro timer; its rules are in timer-rules.ts
  tasks.ts        Task list; the stored format is in task-data.ts
  music.ts        Local music player; what plays next is in playlist-rules.ts
  youtube.ts      YouTube tab and saved list; link parsing is in youtube-link.ts
  youtube-player.ts  The YouTube embed and its messages
  sources.ts      Local / YouTube tabs, shared volume, one source playing at a time
  library.ts      The visitor's own music and background files, in IndexedDB
  settings.ts     The Settings panel
  backup.ts       Export and import; the file format is in backup-format.ts
  background.ts, theme.ts, rain.ts, clock.ts
  store.ts        localStorage helper
  css/, fonts/
public/           Icons, privacy page, 404 page, web app manifest
desktop/          The original Electron app, kept for reference for now
memory-bank/      Project status, decisions and plan
```

Every push to `main` that passes the checks is published to GitHub Pages. Do not commit audio files to this repository.

## License

[MIT](LICENSE). The bundled Inter, Space Grotesk and Noto Sans Thai fonts use the SIL Open Font License; see `src/fonts/`.
