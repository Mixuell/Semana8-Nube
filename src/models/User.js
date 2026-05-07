const mongoose = require("mongoose");
const validator = require("validator");

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      validate: [validator.isEmail, "Email invalido"]
    },
    password: { type: String, required: true },
    fullName: { type: String, required: true, trim: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: "Store", required: true },
    mfaEnabled: { type: Boolean, default: true },
    mfaSecret: { type: String, default: null },
    mfaCode: { type: String, default: null },
    mfaCodeExpiresAt: { type: Date, default: null },
    mfaAttempts: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    active: { type: Boolean, default: true }
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

module.exports = mongoose.model("User", userSchema);
