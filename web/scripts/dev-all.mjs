// `npm run dev` dari folder web/: jalankan server web (port 3000), tunggu
// siap, lalu buka shell Electron. Satu Ctrl+C mematikan keduanya.
// Web saja tetap bisa lewat `npm run dev:web`.
import { spawn, spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const webDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP_URL = "http://localhost:3000";
const isWin = process.platform === "win32";

let web = null;
let desktop = null;
let stopping = false;

function spawnNpm(args) {
  return isWin
    ? spawn("cmd.exe", ["/c", "npm", ...args], { cwd: webDir, stdio: "inherit" })
    : spawn("npm", args, { cwd: webDir, stdio: "inherit" });
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (isWin) {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

function shutdown(code) {
  if (stopping) return;
  stopping = true;
  killTree(desktop);
  killTree(web);
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

console.log("[dev] Menjalankan web di http://localhost:3000 ...");
web = spawnNpm(["run", "dev:web"]);
web.on("exit", (code) => {
  if (!desktop) {
    console.error("[dev] Server web berhenti sebelum Electron dibuka. Keluar.");
    process.exit(code ?? 1);
  }
  console.error("[dev] Server web berhenti — menutup Electron.");
  shutdown(code ?? 1);
});

async function waitForWeb() {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (web.exitCode !== null) return false;
    try {
      const res = await fetch(`${APP_URL}/login`, {
        signal: AbortSignal.timeout(2_000),
      });
      if (res.ok) return true;
    } catch {
      // server belum siap
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

const ready = await waitForWeb();
if (!ready) {
  console.error("[dev] Web tidak siap dalam 90 detik (port 3000 mungkin sudah dipakai — matikan server lain dulu, lalu coba lagi).");
  shutdown(1);
}

console.log("[dev] Web siap. Membuka Electron ... Tekan Ctrl+C untuk berhenti.");
desktop = spawnNpm(["run", "desktop:dev"]);
desktop.on("error", (error) => {
  console.error(`[dev] Electron gagal dibuka: ${error.message}`);
  shutdown(1);
});
desktop.on("exit", (code) => {
  console.log("[dev] Electron ditutup — menutup server web.");
  shutdown(code ?? 0);
});
