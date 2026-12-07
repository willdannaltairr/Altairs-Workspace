"use strict";

const { contextBridge } = require("electron");

/**
 * Permukaan sekecil mungkin: renderer hanya perlu tahu bahwa ia berjalan di
 * dalam shell desktop. Tidak ada akses filesystem, shell, atau IPC sensitif.
 */
contextBridge.exposeInMainWorld("altairDesktop", {
  isDesktop: true,
  platform: process.platform,
});
