const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('musicAPI', {
  getMusicFiles: () => ipcRenderer.invoke('get-music-files'),
  saveMusicFiles: (filePaths) => ipcRenderer.invoke('save-music-files', filePaths),
  deleteMusicFile: (fileName) => ipcRenderer.invoke('delete-music-file', fileName),
  // File.path is deprecated (removed in Electron 32); webUtils is the supported replacement.
  getPathForFile: (file) => webUtils.getPathForFile(file),
});

contextBridge.exposeInMainWorld('backgroundAPI', {
  getBackgrounds: () => ipcRenderer.invoke('get-backgrounds'),
  saveBackgrounds: (filePaths) => ipcRenderer.invoke('save-backgrounds', filePaths),
  deleteBackground: (fileName) => ipcRenderer.invoke('delete-background', fileName),
  getPathForFile: (file) => webUtils.getPathForFile(file),
});

contextBridge.exposeInMainWorld('youtubeAPI', {
  getPlayerUrl: () => ipcRenderer.invoke('get-youtube-player-url'),
});
