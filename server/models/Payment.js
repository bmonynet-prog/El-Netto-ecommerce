const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    method: {
      type: String,
      enum: ["cash_on_delivery", "khqr_manual"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "paid", "failed", "expired", "cancelled"],
      default: "pending",
    },
    amount: { type: Number, min: 0, required: true },
    proof: { type: String, default: "" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Payment", paymentSchema);
