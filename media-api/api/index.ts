import express from "express";
import altairMediaApp from "../src/app.js";

// Entry Vercel (serverless): bungkus app yang sama tanpa listen().
// Import express literal di berkas ini wajib agar builder @vercel/express
// mendeteksi entry point dengan benar.
const app = express();

app.use(altairMediaApp);

export default app;
