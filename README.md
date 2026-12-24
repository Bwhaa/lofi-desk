# Lofi Desk

A cozy focus dashboard for the browser: a Pomodoro timer, a task list, a player for your own music,
YouTube streams, color themes and an animated rainy city scene.

The project is being moved from a Windows desktop app (Electron) to a website. Progress is tracked in
[memory-bank/status.md](memory-bank/status.md).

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
  tasks.ts        Task list
  music.ts        Local music player and playlist
  youtube.ts      YouTube player and saved list; link parsing is in youtube-link.ts
  sources.ts      Local / YouTube tabs, shared volume, one source playing at a time
  library.ts      The visitor's own music and background files
  background.ts, theme.ts, rain.ts, clock.ts
  store.ts        localStorage helper
  css/, fonts/
public/youtube/   YouTube player page, shown in an iframe
desktop/          The original Electron app, kept for reference until the website is complete
memory-bank/      Project status, decisions and plan
```

Music and background files are never uploaded. Do not commit audio files to this repository.

## License

[MIT](LICENSE). The bundled Inter and Space Grotesk fonts use the SIL Open Font License; see `src/fonts/`.
