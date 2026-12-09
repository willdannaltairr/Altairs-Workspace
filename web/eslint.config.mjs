import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Proses utama dan preload Electron adalah CommonJS: `require()` di sana
    // bukan pilihan gaya, melainkan kontrak runtime Electron. Aturan ESM milik
    // Next.js tidak berlaku; pengecualian dibatasi ke dua berkas itu saja.
    files: ["../desktop/main.js", "../desktop/preload.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Hasil build yang tidak pernah ditulis tangan.
    "../desktop/release/**",
    "media-api/dist/**",
  ]),
]);

export default eslintConfig;
