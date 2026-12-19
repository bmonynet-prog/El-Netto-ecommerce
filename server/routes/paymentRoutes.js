const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const Joi = require("joi");
const mongoose = require("mongoose");
const multer = require("multer");
const auth = require("../middleware/auth");
const Order = require("../models/Order");
const Payment = require("../models/Payment");

const router = express.Router();
const uploadDir = path.join(__dirname, "..", "uploads", "payments");
fs.mkdirSync(uploadDir, { recursive: true });

const imageExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDir),
    filename: (_req, file, callback) =>
      callback(null, `${crypto.randomBytes(16).toString("hex")}${imageExtensions[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!imageExtensions[file.mimetype]) {
      const error = new Error("Payment proof must be a JPEG, PNG, WebP, or PDF file");
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

const manualKhqrConfigured = () =>
  Boolean(process.env.KHQR_QR_IMAGE_URL || process.env.KHQR_PAYMENT_INSTRUCTIONS);

const availableMethods = () => [
  {
    id: "cash_on_delivery",
    label: "Cash on Delivery",
    instructions: "Pay the delivery person when your order arrives.",
  },
  ...(manualKhqrConfigured()
    ? [{
        id: "khqr_manual",
        label: "KHQR bank transfer (manual verification)",
        instructions: process.env.KHQR_PAYMENT_INSTRUCTIONS || "Scan the QR code and upload your payment receipt.",
        qrImageUrl: process.env.KHQR_QR_IMAGE_URL || "",
      }]
    : []),
];

const publicPayment = (payment, order, method) => ({
  paymentId: payment._id,
  orderId: order._id,
  reference: order.reference,
  method: payment.method,
  status: payment.status,
  amount: payment.amount,
  instructions: method?.instructions || "",
  qrImageUrl: method?.qrImageUrl || "",
});

const discardUploadedProof = async (file) => {
  if (file) {
    await fs.promises.rm(path.join(uploadDir, file.filename), { force: true });
  }
};

router.get("/methods", (_req, res) => res.json(availableMethods()));

router.post("/", auth, (req, res, next) => {
  upload.single("paymentProof")(req, res, (error) => {
    if (error) return next(error);
    return next();
  });
}, async (req, res) => {
  const { error, value } = Joi.object({
    orderId: Joi.string().hex().length(24).required(),
    method: Joi.string().valid("cash_on_delivery", "khqr_manual").required(),
  }).validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) {
    await discardUploadedProof(req.file);
    return res.status(400).json({
      message: error.details.map((detail) => detail.message).join(", "),
    });
  }

  const method = availableMethods().find(({ id }) => id === value.method);
  if (!method) {
    await discardUploadedProof(req.file);
    return res.status(503).json({ message: "KHQR manual payment is not configured" });
  }
  if (value.method === "khqr_manual" && !req.file) {
    return res.status(400).json({ message: "Upload your KHQR payment receipt to continue" });
  }
  if (value.method === "cash_on_delivery" && req.file) {
    await discardUploadedProof(req.file);
    return res.status(400).json({ message: "Payment proof is not needed for cash on delivery" });
  }

  try {
    const order = await Order.findById(value.orderId);
    if (!order) {
      await discardUploadedProof(req.file);
      return res.status(404).json({ message: "Order not found" });
    }
    if (req.user.role !== "admin" && String(order.user) !== String(req.user._id)) {
      await discardUploadedProof(req.file);
      return res.status(403).json({ message: "You cannot pay for this order" });
    }
    if (order.status !== "pending") {
      await discardUploadedProof(req.file);
      return res.status(409).json({ message: "This order is no longer awaiting payment" });
    }

    const existing = await Payment.findOne({ order: order._id });
    if (existing) {
      await discardUploadedProof(req.file);
      if (existing.method !== value.method) {
        return res.status(409).json({ message: "A payment method was already selected for this order" });
      }
      return res.status(200).json(publicPayment(existing, order, method));
    }

    let payment;
    try {
      payment = await Payment.create({
        // A payment shares its order ID so the primary-key index prevents duplicates.
        _id: order._id,
        order: order._id,
        user: order.user,
        method: value.method,
        amount: order.total,
        proof: req.file?.filename || "",
      });
    } catch (createError) {
      if (createError.code !== 11000) throw createError;
      await discardUploadedProof(req.file);
      payment = await Payment.findOne({ order: order._id });
      if (!payment || payment.method !== value.method) {
        return res.status(409).json({ message: "A payment request already exists for this order" });
      }
      return res.status(200).json(publicPayment(payment, order, method));
    }

    try {
      order.payment = payment._id;
      if (req.file) order.paymentProof = req.file.filename;
      await order.save();
    } catch (saveError) {
      await Payment.deleteOne({ _id: payment._id });
      await discardUploadedProof(req.file);
      throw saveError;
    }

    return res.status(201).json(publicPayment(payment, order, method));
  } catch (requestError) {
    await discardUploadedProof(req.file);
    console.error("Payment initialization failed:", requestError.message);
    return res.status(500).json({ message: "Could not initialize payment" });
  }
});

router.get("/:id", auth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid payment ID" });
  }
  try {
    const payment = await Payment.findById(req.params.id).populate("order", "reference status");
    if (!payment) return res.status(404).json({ message: "Payment not found" });
    if (req.user.role !== "admin" && String(payment.user) !== String(req.user._id)) {
      return res.status(403).json({ message: "You cannot view this payment" });
    }
    return res.json({
      paymentId: payment._id,
      orderId: payment.order._id,
      reference: payment.order.reference,
      orderStatus: payment.order.status,
      method: payment.method,
      status: payment.status,
      amount: payment.amount,
    });
  } catch (error) {
    console.error("Payment lookup failed:", error.message);
    return res.status(500).json({ message: "Could not retrieve payment status" });
  }
});

module.exports = router;
