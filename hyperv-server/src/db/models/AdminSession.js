import mongoose from "mongoose";

const adminSessionSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { versionKey: false }
);

export const AdminSession = mongoose.model(
  "AdminSession",
  adminSessionSchema
);
