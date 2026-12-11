import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import { connectDB } from "./db/index.js";
import { productsRouter } from "./routes/products.js";
import { checkoutRouter } from "./routes/checkout.js";
import { contactRouter } from "./routes/contact.js";
import { adminAuthRouter } from "./routes/adminAuth.js";
import { adminOrdersRouter } from "./routes/adminOrders.js";
import { adminProductsRouter } from "./routes/adminProducts.js";

const app = express();
const PORT = process.env.PORT || 4000;

// CORS_ORIGIN can be a single origin or a comma-separated list, e.g.
//   CORS_ORIGIN=https://hyper-v.vercel.app,https://www.mysite.com
// Trailing slashes are ignored. Use "*" to allow every origin.
// localhost / 127.0.0.1 on any port are always allowed, so local dev works
// even if Vite picks another port (5174...) or you open the site via 127.0.0.1.
const normalizeOrigin = (o) => o.trim().replace(/\/+$/, "");
const CORS_ORIGINS = (process.env.CORS_ORIGIN || "https://hyper-v.vercel.app")
  .split(",")
  .map(normalizeOrigin)
  .filter(Boolean);
const LOCAL_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

function isAllowedOrigin(origin) {
  if (!origin) return true; // curl, server-to-server, same-origin
  const o = normalizeOrigin(origin);
  return CORS_ORIGINS.includes("*") || CORS_ORIGINS.includes(o) || LOCAL_ORIGIN_RE.test(o);
}

app.use(
  cors({
    // A disallowed origin simply gets no CORS headers (the browser blocks it).
    // It must NOT throw, otherwise every blocked request becomes a 500.
    origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
  })
);
app.use(express.json());

let dbError = null; // last MongoDB connection error, shown on /api/health

app.get("/", (req, res) => {
  res.status(200).json({
    service: "HyperV API",
    status: "running",
    health: "/api/health",
  });
});

app.get("/api/health", (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ ok: dbUp, db: dbUp ? "connected" : "disconnected", error: dbUp ? null : dbError });
});

// While MongoDB is down, answer with a clear 503 instead of hanging/crashing
// (a crashed process is what shows up as "502 Bad Gateway" on Railway/Vercel).
app.use("/api", (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();
  res.status(503).json({ error: "Database is not connected yet. Check MONGODB_URI and Atlas Network Access." });
});

app.use("/api/products", productsRouter);
app.use("/api/checkout", checkoutRouter);
app.use("/api/contact", contactRouter);
app.use("/api/admin", adminAuthRouter);
app.use("/api/admin/orders", adminOrdersRouter);
app.use("/api/admin/products", adminProductsRouter);

// --- 404 -------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// --- Error handler -----------------------------------------------------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Malformed JSON body, payload too large, etc. are the client's fault.
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body is too large" });
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

async function connectWithRetry() {
  for (;;) {
    try {
      await connectDB();
      dbError = null;
      return;
    } catch (err) {
      dbError = err.message;
      console.error("Failed to connect to MongoDB:", err.message);
      console.error(
        "Check MONGODB_URI in hyperv-server/.env (or Railway Variables), and that " +
          "Atlas -> Network Access allows your server (0.0.0.0/0). Retrying in 10s..."
      );
      await new Promise((r) => setTimeout(r, 10000));
    }
  }
}

// Start listening first so the platform's health check passes and /api/health
// can report what's wrong, then keep retrying the database in the background.
app.listen(PORT, () => {
  console.log(`hyperv-server listening on port ${PORT}`);
});
connectWithRetry();
