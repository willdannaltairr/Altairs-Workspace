import app from "./app.js";
import { registrySummary } from "./providers.js";

// Entry lokal (Render / `npm run dev`): listen seperti biasa.
// Di Vercel, entry-nya api/index.ts yang memakai app yang sama tanpa listen.
const PORT = Number(process.env.PORT ?? 8787);

app.listen(PORT, () => {
  const summary = registrySummary();
  console.log(`media-api berjalan di :${PORT}`);
  for (const [kind, providers] of Object.entries(summary)) {
    console.log(`  ${kind}: ${providers.join(", ")}`);
  }
  if (!process.env.MEDIA_API_TOKEN) {
    console.warn("PERINGATAN: MEDIA_API_TOKEN kosong — semua permintaan akan ditolak.");
  }
});
