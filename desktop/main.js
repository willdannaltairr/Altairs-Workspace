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
 * Fase 8 menambahkan: tray, jendela notch selalu-di-atas, autostart,
 * hotkey global Alt+Space (membuka notch + modal quick-capture di aplikasi),
 * dan pengecekan pembaruan otomatis bila feed update dikonfigurasi.
 *
 * Jalankan `npm run smoke` untuk membuktikan shell benar-benar memuat APP_URL
 * lalu keluar sendiri — dipakai sebagai uji, bukan untuk pemakaian harian.
 */

const { app, BrowserWindow, Menu, Tray, globalShortcut, ipcMain, session, shell, nativeImage } = require("electron");
const path = require("node:path");

const APP_URL = process.env.ALTAIR_APP_URL || "http://localhost:3000";
const SMOKE = process.argv.includes("--smoke");
const SMOKE_TIMEOUT_MS = 30_000;

let mainWindow = null;
let notchWindow = null;
let tray = null;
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

function showMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

/** Minta renderer membuka modal quick-capture (handler Alt+Space di web). */
function dispatchCaptureShortcut() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents
    .executeJavaScript(
      "window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', altKey: true, bubbles: true }))",
      true,
    )
    .catch(() => undefined);
}

function createNotchWindow() {
  if (notchWindow && !notchWindow.isDestroyed()) {
    notchWindow.show();
    notchWindow.focus();
    return;
  }
  notchWindow = new BrowserWindow({
    width: 520,
    height: 132,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: "#0b0b0c",
    title: "Altair Notch",
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  hardenWebContents(notchWindow.webContents);
  const { width } = require("electron").screen.getPrimaryDisplay().workAreaSize;
  notchWindow.setPosition(Math.max(0, Math.floor((width - 520) / 2)), 8);
  notchWindow.once("ready-to-show", () => notchWindow && notchWindow.show());
  notchWindow.on("closed", () => {
    notchWindow = null;
  });
  notchWindow.loadURL(`${APP_URL.replace(/\/$/, "")}/today`);
}

function toggleNotchWindow() {
  if (notchWindow && !notchWindow.isDestroyed()) {
    notchWindow.hide();
    return;
  }
  createNotchWindow();
}

function openCaptureFromAnywhere() {
  // Kriteria fase: Alt+Space membuka notch dari aplikasi mana pun, lalu
  // pengguna bisa langsung menangkap teks di modal aplikasi web.
  toggleNotchWindow();
  showMainWindow();
  dispatchCaptureShortcut();
}

function setupTray() {
  const iconPath = path.join(__dirname, "build", "icon.png");
  let icon = nativeImage.createFromPath(iconPath);
  if (!icon.isEmpty()) icon = icon.resize({ width: 16, height: 16 });
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
  tray.setToolTip("Altair's Workspace");

  function buildMenu() {
    const loginSettings = app.getLoginItemSettings();
    return Menu.buildFromTemplate([
      { label: "Buka Altair's Workspace", click: () => showMainWindow() },
      { label: "Quick capture (Alt+Space)", click: () => openCaptureFromAnywhere() },
      { label: "Tampilkan/sembunyikan notch", click: () => toggleNotchWindow() },
      {
        label: "Mulai saat login",
        type: "checkbox",
        checked: Boolean(loginSettings.openAtLogin),
        click: (item) => {
          app.setLoginItemSettings({ openAtLogin: item.checked, path: process.execPath, args: [] });
        },
      },
      { type: "separator" },
      { label: "Keluar", click: () => app.quit() },
    ]);
  }
  tray.setContextMenu(buildMenu());
  tray.on("click", () => showMainWindow());
  tray.on("right-click", () => tray.setContextMenu(buildMenu()));
}

function setupGlobalShortcut() {
  const ok = globalShortcut.register("Alt+Space", () => openCaptureFromAnywhere());
  if (!ok) {
    // Sering bentrok dengan launcher lain (mis. PowerToys Run). Aplikasi web
    // tetap bisa memakai Alt+Space saat jendela fokus.
    console.warn("Hotkey global Alt+Space tidak bisa didaftarkan (mungkin bentrok aplikasi lain).");
  }
}

function setupAutoUpdater() {
  // Updater hanya masuk akal untuk build terpasang dengan feed yang disetel
  // (electron-builder.yml: publish). Tanpa feed, tidak ada yang terjadi.
  if (SMOKE || !app.isPackaged) return;
  try {
    const { autoUpdater } = require("electron-updater");
    autoUpdater.autoDownload = false;
    autoUpdater.on("update-available", () => {
      autoUpdater.downloadUpdate().catch(() => undefined);
    });
    autoUpdater.on("update-downloaded", () => {
      autoUpdater.quitAndInstall();
    });
    autoUpdater.checkForUpdates().catch(() => undefined);
  } catch {
    // Paket belum terpasang di build lama — abaikan diam-diam.
  }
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

  // Menu bawaan disembunyikan: aplikasi ini tidak butuh menu File/Edit bawaan, dan
  // Alt+Space sudah dipakai quick-capture di dalam aplikasi.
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

// Jembatan kecil renderer → main: renderer boleh meminta notch dibuka.
ipcMain.on("altair:toggle-notch", () => toggleNotchWindow());
ipcMain.on("altair:open-capture", () => openCaptureFromAnywhere());

// Satu instance saja: membuka exe dua kali memfokuskan jendela yang sudah ada.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    showMainWindow();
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
    if (!SMOKE) {
      setupTray();
      setupGlobalShortcut();
    }
    setupAutoUpdater();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
  });

  app.on("window-all-closed", () => {
    // Windows: keluar sepenuhnya saat jendela utama ditutup, kecuali tray
    // masih hidup agar aplikasi bisa dibuka lagi dari baki sistem.
    if (process.platform !== "darwin" && !tray) app.quit();
  });
}
