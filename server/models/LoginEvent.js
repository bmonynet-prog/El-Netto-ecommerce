const mongoose = require("mongoose");

const loginEventSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    status: {
      type: String,
      enum: ["success", "failed"],
      required: true,
    },
    reason: {
      type: String,
      enum: ["success", "invalid_credentials", "inactive_account", "unauthorized_role"],
      required: true,
    },
    ipAddress: { type: String, maxlength: 64, default: "" },
    userAgent: { type: String, maxlength: 500, default: "" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("LoginEvent", loginEventSchema);
