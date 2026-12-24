# Lofi Desk

A cozy focus dashboard for Windows, built with Electron. It has a Pomodoro timer, a task list,
a local music player, YouTube playback as a full-screen video background, switchable color themes
and an animated rainy city scene.

## Features

- **Pomodoro timer**: focus (25 min), short break (5 min) and long break (15 min) by default, with a progress ring. Change the lengths and rounds in Settings (⚙). When a session ends it plays a chime, shows a Windows notification and switches to the next mode (a long break after every 4 focus rounds).
- **Task list**: saved to the app's local storage, so your tasks are still there after you close and reopen it. Click the circle to mark a task done, double-click its text to edit it, and use **Clear done** to remove finished tasks.
- **Music player**: plays your own audio files (`.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`), with play/pause, next/previous, shuffle, repeat (all / one / off), a seek bar and a searchable playlist. Tracks you added can be removed from the list (✕). The app remembers the volume and the last track.
- **YouTube**: paste a video, live stream or playlist link and it plays as the full-screen background. Save favourites to a list (☆). A few lofi live streams are included to start with. Only one source (local or YouTube) plays at a time.
- **Themes**: Pink Glass, Midnight, Soft Cream and Sunset. The app remembers your choice.
- **Ambient scene**: animated rain over a night-time city skyline
- **Custom background**: in Settings (⚙) → Background, add your own images (jpg, png, webp, gif) or looping videos (mp4, webm). You can turn the rain on or off and darken the background so the panels stay readable.
- **Clock** in the top bar

## Run it on Windows

You need **Node.js** installed first: https://nodejs.org (the LTS version; just click through the installer).

Open a terminal (PowerShell or Command Prompt) in the project folder and run:

```
npm install
npm start
```

The app opens in its own window. Use this while you're developing or testing.

## Build a .exe you can double-click

```
npm run dist
```

This creates a **portable .exe** (`dist/Lofi Desk 1.0.0.exe`): one file you can put on your Desktop,
pin to your taskbar or copy to another PC. No installer and no admin rights are needed.

## Adding music

The player loads tracks from these folders, in this order:

1. `%APPDATA%\lofi-desk\lofi-desk-music`: files you add with the app's upload button are copied here
2. `mp3/`: in the project folder (only while running with `npm start`; it is not packed into the .exe)
3. `src/music/`: if you create it, it is packed into the .exe

If the same file name shows up in more than one folder, the player only lists it once.

## Project structure

```
main.js          Electron entry point: opens the window, lists and copies music files (IPC)
                 and serves the YouTube player page on 127.0.0.1
preload.js       Exposes window.musicAPI and window.youtubeAPI to the page
icon.png         App icon
mp3/             Local music used during development
src/
  index.html     Page markup; loads the CSS and JS below
  fonts/         Bundled Inter and Space Grotesk fonts with their licenses
  youtube/       YouTube player page (runs in an iframe served from 127.0.0.1)
  css/
    fonts.css       @font-face rules for the bundled fonts
    variables.css   Color tokens and the theme palettes
    base.css, layout.css, components.css, responsive.css
    app.css         Imports the other stylesheets
  js/
    store.js     Small localStorage helper used by the other modules
    theme.js     Theme switching and the settings panel
    background.js  Custom background images / videos
    clock.js     Top-bar clock
    rain.js      Rain animation
    timer.js     Pomodoro timer and its settings
    tasks.js     Task list
    sources.js   Local / YouTube tabs; makes sure only one source plays at a time
    music.js     Local music player and playlist
    youtube.js   YouTube links, saved list and the video background
  version1/      Old single-file version (left out of the build)
```

## Customize it

- **Colors and themes**: edit `src/css/variables.css`. Each theme is a `body[data-theme="..."]` block.
- **Timer lengths**: change them in Settings (⚙). The defaults are `DEFAULT_TIMER_SETTINGS` in `src/js/timer.js`.
- **Starter YouTube streams**: edit `YT_PRESETS` in `src/js/youtube.js` (used the first time the app runs).
- **Amount of rain**: change `DROP_COUNT` in `src/js/rain.js`.
- **Window size**: change `width`, `height`, `minWidth` and `minHeight` in `main.js`.

## Notes

- Fonts (Inter and Space Grotesk, SIL Open Font License) are bundled in `src/fonts/`, so the app works offline.
- Background files you add are copied to `%APPDATA%\lofi-desk\lofi-desk-backgrounds`, so the originals can be moved or deleted.
- YouTube needs an internet connection and may show ads. Nothing is loaded from YouTube until you press play.
- Some videos can't play inside other apps because their owner turned off embedding. The app shows a message and an **Open on YouTube** link instead.
- YouTube won't play embedded videos on `file://` pages, so `main.js` serves the small player page from a local server on `127.0.0.1` (random port, only reachable from your own PC).
- If a track you add has the same name as a different file already in the library, it is saved as `name (2).mp3` and doesn't overwrite the original.

## Autostart with Windows (optional)

Right-click the built `.exe` → "Create shortcut", then move that shortcut into:

```
shell:startup
```

(Paste that into the File Explorer address bar to open the Startup folder.)
The app then starts automatically whenever you log in.
