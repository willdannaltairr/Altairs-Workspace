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

const { app, BrowserWindow, Menu, Tray, clipboard, globalShortcut, ipcMain, Notification, session, shell, nativeImage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { execFile } = require("node:child_process");

const APP_URL = process.env.ALTAIR_APP_URL || "http://localhost:3000";
const SMOKE = process.argv.includes("--smoke");
const SMOKE_TIMEOUT_MS = 30_000;

let mainWindow = null;
let notchWindow = null;
let dictationWindow = null;
let tray = null;
let smokeTimer = null;
let usageTimer = null;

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

function createDictationWindow() {
  if (dictationWindow && !dictationWindow.isDestroyed()) {
    dictationWindow.show();
    dictationWindow.focus();
    return;
  }
  dictationWindow = new BrowserWindow({
    width: 460,
    height: 340,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: "#0b0b0c",
    title: "Altair Dikte",
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  hardenWebContents(dictationWindow.webContents);
  const { width } = require("electron").screen.getPrimaryDisplay().workAreaSize;
  dictationWindow.setPosition(Math.max(0, Math.floor((width - 460) / 2)), 8);
  dictationWindow.once("ready-to-show", () => dictationWindow && dictationWindow.show());
  dictationWindow.on("closed", () => {
    dictationWindow = null;
  });
  dictationWindow.loadURL(`${APP_URL.replace(/\/$/, "")}/dictation`);
}

function toggleDictationWindow() {
  if (dictationWindow && !dictationWindow.isDestroyed() && dictationWindow.isVisible()) {
    dictationWindow.hide();
    return;
  }
  createDictationWindow();
}

// ---------------------------------------------------------------------------
// Pelacakan waktu aplikasi (Fase 8): sampel jendela terdepan tiap 15 detik,
// disimpan lokal di userData (tidak pernah dikirim ke server).
// ---------------------------------------------------------------------------
const USAGE_INTERVAL_MS = 15_000;

function usageFilePath() {
  return path.join(app.getPath("userData"), "app-usage.json");
}

function loadUsage() {
  try {
    return JSON.parse(fs.readFileSync(usageFilePath(), "utf8"));
  } catch {
    return {};
  }
}

function saveUsage(usage) {
  try {
    fs.writeFileSync(usageFilePath(), JSON.stringify(usage));
  } catch {
    // Gagal menulis tidak fatal; sampel berikutnya mencoba lagi.
  }
}

function todayKey() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function sampleForegroundApp() {
  if (process.platform !== "win32") return;
  const script = [
    "Add-Type -Namespace A -Name U -MemberDefinition '[DllImport(\"user32.dll\")] public static extern IntPtr GetForegroundWindow(); [DllImport(\"user32.dll\", CharSet=CharSet.Auto)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);'",
    "$h = [A.U]::GetForegroundWindow(); if ($h -eq [IntPtr]::Zero) { exit }; $sb = New-Object System.Text.StringBuilder 512; [void][A.U]::GetWindowText($h, $sb, 512); $pid = (Get-Process -Id (Get-Process | Where-Object { $_.MainWindowHandle -eq $h } | Select-Object -First 1).Id -ErrorAction SilentlyContinue).ProcessName; $obj = @{ process = $pid; title = $sb.ToString() }; $obj | ConvertTo-Json -Compress",
  ].join("\n");
  execFile(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", script],
    { timeout: 8000, windowsHide: true },
    (error, stdout) => {
      if (error || !stdout) return;
      try {
        const { process: proc, title } = JSON.parse(stdout.trim());
        if (!proc || proc === "electron" || /Altair/i.test(title || "")) return;
        const usage = loadUsage();
        const day = todayKey();
        usage[day] = usage[day] || {};
        usage[day][proc] = (usage[day][proc] || 0) + USAGE_INTERVAL_MS / 1000;
        saveUsage(usage);
      } catch {
        // Sampel berikutnya mencoba lagi.
      }
    },
  );
}

function setupUsageTracking() {
  sampleForegroundApp();
  usageTimer = setInterval(sampleForegroundApp, USAGE_INTERVAL_MS);
}

function usageMenuItems() {
  const usage = loadUsage();
  const today = usage[todayKey()] || {};
  const entries = Object.entries(today).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (entries.length === 0) {
    return [{ label: "Belum ada data hari ini", enabled: false }];
  }
  return entries.map(([proc, seconds]) => {
    const minutes = Math.round(seconds / 60);
    return { label: `${proc} — ${minutes} mnt`, enabled: false };
  });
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
      { label: "Dikte (Ctrl+Alt+D)", click: () => toggleDictationWindow() },
      { label: "Tampilkan/sembunyikan notch", click: () => toggleNotchWindow() },
      { label: "Waktu aplikasi hari ini", submenu: usageMenuItems() },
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

function setupTrackingShortcut() {
  const okDictate = globalShortcut.register("CommandOrControl+Alt+D", () => toggleDictationWindow());
  if (!okDictate) {
    console.warn("Hotkey global Ctrl+Alt+D tidak bisa didaftarkan (mungkin bentrok aplikasi lain).");
  }
}

function setupGlobalShortcut() {
  setupTrackingShortcut();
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

// Hasil dikte dari halaman /dictation: salin ke clipboard agar bisa ditempel
// ke aplikasi aktif mana pun dengan Ctrl+V, lalu sembunyikan jendela dikte.
ipcMain.on("altair:dictation-result", (_event, text) => {
  if (typeof text !== "string" || !text.trim()) return;
  clipboard.writeText(text.trim());
  if (dictationWindow && !dictationWindow.isDestroyed()) dictationWindow.hide();
  if (Notification.isSupported()) {
    new Notification({
      title: "Altair Dikte",
      body: "Hasil dikte disalin — tempel dengan Ctrl+V di aplikasi tujuan.",
    }).show();
  }
});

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

    // Ad blocker jaringan khusus shell Electron: permintaan ke domain iklan
    // dibatalkan sebelum dimuat, termasuk dari frame embed film. Di web/PWA
    // lapisan yang sama adalah sandbox iframe tanpa allow-popups.
    const AD_HOSTS = [
      "doubleclick.net",
      "googlesyndication.com",
      "googletagmanager.com",
      "googleadservices.com",
      "popads.net",
      "popcash.net",
      "exoclick.com",
      "propellerads.com",
      "adsterra.com",
      "trafficjunky.com",
      "mgid.com",
      "outbrain.com",
      "taboola.com",
      "amazon-adsystem.com",
      "scorecardresearch.com",
      "criteo.com",
    ];
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ["http://*/*", "https://*/*"] },
      (details, callback) => {
        try {
          const host = new URL(details.url).hostname;
          const blocked = AD_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
          callback({ cancel: blocked });
        } catch {
          callback({ cancel: false });
        }
      },
    );

    createWindow();
    if (!SMOKE) {
      setupTray();
      setupGlobalShortcut();
      setupUsageTracking();
    }
    setupAutoUpdater();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
    if (usageTimer) clearInterval(usageTimer);
  });

  app.on("window-all-closed", () => {
    // Windows: keluar sepenuhnya saat jendela utama ditutup, kecuali tray
    // masih hidup agar aplikasi bisa dibuka lagi dari baki sistem.
    if (process.platform !== "darwin" && !tray) app.quit();
  });
}
