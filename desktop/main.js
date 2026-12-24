const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');

const AUDIO_FILE_PATTERN = /\.(mp3|wav|m4a|aac|ogg)$/i;

function getMusicRoot() {
  return path.join(app.getPath('userData'), 'lofi-desk-music');
}

/* ---------------- YouTube player host ----------------
 * YouTube refuses to play embeds from file:// pages (error 153: no Referer),
 * so the player runs in an iframe served from a tiny local HTTP server.
 * It only serves the two files below and listens on 127.0.0.1 only. */
const YOUTUBE_DIR = path.join(__dirname, 'src', 'youtube');
const YOUTUBE_FILES = {
  '/player.html': 'text/html; charset=utf-8',
  '/player.js': 'text/javascript; charset=utf-8',
};
let youtubePlayerUrl = null;

function startYouTubeServer() {
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const contentType = YOUTUBE_FILES[pathname];
    if (req.method !== 'GET' || !contentType) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(path.join(YOUTUBE_DIR, pathname), (err, data) => {
      if (err) {
        res.writeHead(500).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' }).end(data);
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      youtubePlayerUrl = `http://127.0.0.1:${server.address().port}/player.html`;
      resolve();
    });
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 940,
    minHeight: 760,
    backgroundColor: '#1a1420',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Links like "Watch on YouTube" open in the default browser, not inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.loadFile('src/index.html');
}

ipcMain.handle('get-youtube-player-url', () => youtubePlayerUrl);

/* ---------------- Local music library ---------------- */
ipcMain.handle('get-music-files', () => {
  // The user library comes first so its copy wins when names collide.
  const musicDirs = [
    { dir: getMusicRoot(), removable: true },
    { dir: path.join(__dirname, 'mp3'), removable: false },
    { dir: path.join(__dirname, 'src', 'music'), removable: false },
  ];

  const results = [];

  for (const { dir, removable } of musicDirs) {
    if (!fs.existsSync(dir)) continue;

    const files = fs.readdirSync(dir)
      .filter((file) => AUDIO_FILE_PATTERN.test(file))
      .sort();

    for (const file of files) {
      if (results.some((entry) => entry.name === file)) continue;
      results.push({ name: file, url: pathToFileURL(path.join(dir, file)).href, removable });
    }
  }

  return results;
});

function isSameFile(pathA, pathB) {
  if (path.resolve(pathA) === path.resolve(pathB)) return true;
  const a = fs.statSync(pathA);
  const b = fs.statSync(pathB);
  return a.size === b.size && fs.readFileSync(pathA).equals(fs.readFileSync(pathB));
}

// Picks a file name in musicDir for sourcePath without overwriting a different
// track: "song.mp3" -> "song (2).mp3". Returns { fileName, exists } where exists
// means an identical copy is already there.
function resolveDestination(musicDir, sourcePath) {
  const { name, ext } = path.parse(sourcePath);

  for (let n = 1; ; n++) {
    const fileName = n === 1 ? `${name}${ext}` : `${name} (${n})${ext}`;
    const destinationPath = path.join(musicDir, fileName);
    if (!fs.existsSync(destinationPath)) return { fileName, exists: false };
    if (isSameFile(sourcePath, destinationPath)) return { fileName, exists: true };
  }
}

// Copies files into a library folder, skipping duplicates. Returns the saved names.
function copyIntoLibrary(libraryDir, filePaths, pattern) {
  fs.mkdirSync(libraryDir, { recursive: true });

  return (Array.isArray(filePaths) ? filePaths : [])
    .filter((sourcePath) => typeof sourcePath === 'string')
    .filter((sourcePath) => pattern.test(sourcePath))
    .map((sourcePath) => {
      const { fileName, exists } = resolveDestination(libraryDir, sourcePath);
      if (!exists) fs.copyFileSync(sourcePath, path.join(libraryDir, fileName));
      return fileName;
    });
}

// Deletes one file from a library folder; refuses anything that isn't a plain file name.
function deleteFromLibrary(libraryDir, fileName, pattern) {
  if (typeof fileName !== 'string' || !pattern.test(fileName)) return false;
  if (path.basename(fileName) !== fileName) return false;

  const filePath = path.join(libraryDir, fileName);
  if (!fs.existsSync(filePath)) return false;
  fs.unlinkSync(filePath);
  return true;
}

ipcMain.handle('save-music-files', (_event, filePaths) => copyIntoLibrary(getMusicRoot(), filePaths, AUDIO_FILE_PATTERN));

// Only removes files from the app's own library copy, never from mp3/ or src/music/.
ipcMain.handle('delete-music-file', (_event, fileName) => deleteFromLibrary(getMusicRoot(), fileName, AUDIO_FILE_PATTERN));

/* ---------------- Custom backgrounds ---------------- */
const BACKGROUND_FILE_PATTERN = /\.(jpe?g|png|webp|gif|avif|mp4|webm)$/i;

function getBackgroundRoot() {
  return path.join(app.getPath('userData'), 'lofi-desk-backgrounds');
}

ipcMain.handle('get-backgrounds', () => {
  const dir = getBackgroundRoot();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((file) => BACKGROUND_FILE_PATTERN.test(file))
    .sort()
    .map((file) => ({ name: file, url: pathToFileURL(path.join(dir, file)).href }));
});

ipcMain.handle('save-backgrounds', (_event, filePaths) => copyIntoLibrary(getBackgroundRoot(), filePaths, BACKGROUND_FILE_PATTERN));

ipcMain.handle('delete-background', (_event, fileName) => deleteFromLibrary(getBackgroundRoot(), fileName, BACKGROUND_FILE_PATTERN));

// Windows only shows notifications for apps with an AppUserModelID; keep this
// in sync with build.appId in package.json.
if (process.platform === 'win32') app.setAppUserModelId('com.yourname.lofidesk');

app.whenReady().then(async () => {
  await startYouTubeServer();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
