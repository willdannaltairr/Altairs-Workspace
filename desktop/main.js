"use strict";

/**
 * Shell desktop Altair's Workspace.
 *
 * Prinsip: jendela ini HANYA membungkus aplikasi web yang sudah online.
 * Tidak ada salinan database, tidak ada logika bisnis di sini — semua data
 * tetap di server, dan sesi memakai cookie yang sama seperti di browser.
 *
 * Keamanan (default Electron modern, jangan dilonggarkan):
 *   - contextIsolation + sandbox aktif, nodeIntegration mati
 *   - navigasi hanya boleh ke origin aplikasi; tautan luar dibuka di browser
 *   - window.open selalu ditolak
 *   - izin perangkat (kamera, mikrofon, notifikasi) dibatasi ke origin aplikasi
 *
 * Jalankan `npm run smoke` untuk membuktikan shell benar-benar memuat APP_URL
 * lalu keluar sendiri — dipakai sebagai uji, bukan untuk pemakaian harian.
 */

const { app, BrowserWindow, Menu, session, shell } = require("electron");
const path = require("node:path");

const APP_URL = process.env.ALTAIR_APP_URL || "http://localhost:3000";
const SMOKE = process.argv.includes("--smoke");
const SMOKE_TIMEOUT_MS = 30_000;

let mainWindow = null;
let smokeTimer = null;

/** Hanya origin aplikasi yang boleh dimuat di jendela ini. */
function isAppUrl(rawUrl) {
  try {
    return new URL(rawUrl).origin === new URL(APP_URL).origin;
  } catch {
    return false;
  }
}

function openExternal(rawUrl) {
  // Hanya http/https; jangan pernah menyerahkan skema lain ke OS.
  try {
    const { protocol } = new URL(rawUrl);
    if (protocol === "https:" || protocol === "http:") shell.openExternal(rawUrl);
  } catch {
    // URL tidak valid: abaikan diam-diam, tidak ada yang perlu diberitahukan.
  }
}

function hardenWebContents(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });

  contents.on("will-navigate", (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      openExternal(url);
    }
  });

  contents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#0b0b0c",
    show: false,
    autoHideMenuBar: true,
    title: "Altair's Workspace",
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
    },
  });

  // Menu bawaan disembunyikan: aplikasi ini tidak butuh menu File/Edit bawaan,
  // dan Alt+Space sudah dipakai command palette di dalam aplikasi.
  Menu.setApplicationMenu(null);

  mainWindow.once("ready-to-show", () => {
    if (!SMOKE) mainWindow.show();
  });

  mainWindow.webContents.on("did-finish-load", () => {
    if (!SMOKE) return;
    const title = mainWindow.webContents.getTitle();
    console.log(`SMOKE_OK ${title}`);
    finishSmoke(0);
  });

  mainWindow.webContents.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
    if (!isMainFrame) return;

    if (SMOKE) {
      console.error(`SMOKE_FAIL ${code} ${description} ${url}`);
      finishSmoke(1);
      return;
    }

    const offline = path.join(__dirname, "offline.html");
    mainWindow.loadFile(offline, { query: { url: APP_URL, reason: `${description} (${code})` } });
  });

  hardenWebContents(mainWindow.webContents);
  mainWindow.loadURL(APP_URL);

  if (SMOKE) {
    smokeTimer = setTimeout(() => {
      console.error("SMOKE_TIMEOUT");
      finishSmoke(2);
    }, SMOKE_TIMEOUT_MS);
  }
}

function finishSmoke(code) {
  if (smokeTimer) clearTimeout(smokeTimer);
  smokeTimer = null;
  app.exit(code);
}

// Satu instance saja: membuka exe dua kali memfokuskan jendela yang sudah ada.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    // Izin perangkat dibatasi ke origin aplikasi; selain itu ditolak.
    const allowed = new Set(["notifications", "media", "clipboard-read"]);
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => {
      const fromApp = isAppUrl(contents.getURL());
      callback(fromApp && allowed.has(permission));
    });

    session.defaultSession.setPermissionCheckHandler((_contents, permission, requestingOrigin) => {
      return isAppUrl(requestingOrigin) && allowed.has(permission);
    });

    app.on("web-contents-created", (_event, contents) => hardenWebContents(contents));

    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    // Windows: keluar sepenuhnya saat jendela ditutup.
    if (process.platform !== "darwin") app.quit();
  });
}
