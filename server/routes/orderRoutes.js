const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const auth = require("../middleware/auth");
const Order = require("../models/Order");

const router = express.Router();

const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

router.post("/", auth, upload.single("paymentProof"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "paymentProof file is required" });
    }

    const order = await Order.create({
      user: req.user.id,
      paymentProof: req.file.filename,
    });

    return res.status(201).json({
      message: "Order submitted",
      orderId: order._id,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create order" });
  }
});

module.exports = router;
