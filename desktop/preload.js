"use strict";

const { contextBridge, ipcRenderer } = require("electron");

/**
 * Permukaan sekecil mungkin: renderer hanya perlu tahu bahwa ia berjalan di
 * dalam shell desktop dan bisa meminta notch/quick-capture dibuka. Tidak ada
 * akses filesystem, shell, atau IPC sensitif lainnya.
 */
contextBridge.exposeInMainWorld("altairDesktop", {
  isDesktop: true,
  platform: process.platform,
  toggleNotch: () => ipcRenderer.send("altair:toggle-notch"),
  openCapture: () => ipcRenderer.send("altair:open-capture"),
  sendDictationResult: (text) => ipcRenderer.send("altair:dictation-result", text),
});
