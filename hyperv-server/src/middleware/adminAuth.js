import crypto from "node:crypto";
import { AdminSession } from "../db/models/AdminSession.js";

// Persist token hashes so sessions work across serverless instances.
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession() {
  const token = crypto.randomBytes(32).toString("hex");
  await AdminSession.create({
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  return token;
}

export async function destroySession(token) {
  await AdminSession.deleteOne({ tokenHash: hashToken(token) });
}

export function checkPassword(candidate) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    throw new Error(
      "ADMIN_PASSWORD is not set in the backend's .env file. Set it and restart the server."
    );
  }
  const a = Buffer.from(String(candidate ?? ""));
  const b = Buffer.from(expected);
  // Constant-time comparison, and matching lengths are required before
  // timingSafeEqual will even run (it throws on length mismatch).
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Express middleware: require a valid `Authorization: Bearer <token>` header.
export async function requireAdmin(req, res, next) {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");

  if (
    scheme !== "Bearer" ||
    !token ||
    !(await AdminSession.exists({
      tokenHash: hashToken(token),
      expiresAt: { $gt: new Date() },
    }))
  ) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  next();
}
