const express = require("express");
const crypto = require("crypto");
const Joi = require("joi");
const auth = require("../middleware/auth");
const Order = require("../models/Order");
const Product = require("../models/Product");
const recordActivity = require("../services/auditLog");
const updateOrderStatus = require("../services/updateOrderStatus");
const admin = require("../middleware/admin");
const mongoose = require("mongoose");

const router = express.Router();

const orderSchema = Joi.object({
  items: Joi.array()
    .items(
      Joi.object({
        productId: Joi.string().hex().length(24).required(),
        quantity: Joi.number().integer().min(1).max(100).required(),
      }),
    )
    .min(1)
    .max(50)
    .required(),
  shipping: Joi.object({
    fullName: Joi.string().trim().min(1).max(160).required(),
    email: Joi.string().trim().email().max(254).required(),
    phone: Joi.string().trim().min(5).max(40).required(),
    address: Joi.string().trim().min(1).max(500).required(),
    city: Joi.string().trim().min(1).max(120).required(),
  }).required(),
  idempotencyKey: Joi.string().trim().min(16).max(100).required(),
});

const orderResponse = (order) => ({
  message: "Order created",
  orderId: order._id,
  reference: order.reference,
  total: order.total,
  status: order.status,
});

router.post("/", auth, async (req, res) => {
  const reservedItems = [];
  let orderSaved = false;
  let idempotencyOrderId;
  let idempotencyKey;
  try {
    const { error, value } = orderSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      return res.status(400).json({
        message: error.details.map((detail) => detail.message).join(", "),
      });
    }

    idempotencyKey = value.idempotencyKey;
    // The primary-key index serializes concurrent retries for the same checkout.
    idempotencyOrderId = new mongoose.Types.ObjectId(
      crypto.createHash("sha256")
        .update(`${req.user._id}:${idempotencyKey}`)
        .digest("hex")
        .slice(0, 24),
    );
    const existingOrder = await Order.findOne({
      _id: idempotencyOrderId,
      user: req.user._id,
      idempotencyKey,
    });
    if (existingOrder) return res.status(200).json(orderResponse(existingOrder));

    const quantities = new Map();
    for (const item of value.items) {
      quantities.set(
        item.productId,
        (quantities.get(item.productId) || 0) + item.quantity,
      );
    }
    const productIds = [...quantities.keys()];
    const products = await Product.find({
      _id: { $in: productIds },
      isActive: true,
    });
    if (products.length !== productIds.length) {
      return res.status(400).json({ message: "One or more products are unavailable" });
    }
    if (products.some((product) => product.isDemo)) {
      return res.status(400).json({ message: "Demo catalog products cannot be purchased" });
    }

    const productMap = new Map(products.map((product) => [String(product._id), product]));
    const items = productIds.map((productId) => {
      const product = productMap.get(productId);
      return {
        product: product._id,
        name: product.name,
        price: Math.round(product.price * (100 - (product.discount || 0))) / 100,
        quantity: quantities.get(productId),
      };
    });
    for (const item of items) {
      const reserved = await Product.findOneAndUpdate(
        {
          _id: item.product,
          isActive: true,
          stock: { $gte: item.quantity },
        },
        { $inc: { stock: -item.quantity } },
        { new: true },
      );
      if (!reserved) {
        const error = new Error(`${item.name} is out of stock`);
        error.status = 409;
        throw error;
      }
      reservedItems.push(item);
    }

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const order = await Order.create({
      _id: idempotencyOrderId,
      user: req.user.id,
      items,
      total,
      shipping: value.shipping,
      reference: `ELN-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
      idempotencyKey,
    });
    orderSaved = true;
    try {
      await recordActivity(req, {
        action: "order.created",
        entity: "Order",
        entityId: order._id,
        details: { reference: order.reference, total: order.total },
      });
    } catch (activityError) {
      console.error("Order activity logging failed:", activityError.message);
    }

    return res.status(201).json(orderResponse(order));
  } catch (error) {
    console.error("Order submission failed:", error.message);
    if (!orderSaved) {
      try {
        for (const item of reservedItems.reverse()) {
          await Product.updateOne(
            { _id: item.product },
            { $inc: { stock: item.quantity } },
          );
        }
      } catch (rollbackError) {
        console.error("Order reservation rollback failed:", rollbackError.message);
        return res.status(500).json({
          message: "Order failed and inventory rollback requires administrator attention",
        });
      }
    }
    if (idempotencyOrderId) {
      const existingOrder = await Order.findOne({
        _id: idempotencyOrderId,
        user: req.user._id,
        idempotencyKey,
      });
      if (existingOrder) return res.status(200).json(orderResponse(existingOrder));
    }
    return res.status(error.status || 500).json({
      message: error.status ? error.message : "Failed to create order",
    });
  }
});

router.get("/", auth, async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = req.user.role === "admin" ? {} : { user: req.user._id };
    if (["pending", "paid", "cancelled"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const [items, total] = await Promise.all([
      Order.find(filter).populate("user", "name email")
        .populate("payment", "method status amount")
        .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Order.countDocuments(filter),
    ]);
    return res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("Order listing failed:", error.message);
    return res.status(500).json({ message: "Could not retrieve orders" });
  }
});

router.get("/:id", auth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid order ID" });
  }
  const order = await Order.findById(req.params.id)
    .populate("user", "name email")
    .populate("payment", "method status amount");
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (req.user.role !== "admin" && String(order.user._id) !== String(req.user._id)) {
    return res.status(403).json({ message: "You cannot access this order" });
  }
  return res.json(order);
});

router.put("/:id/status", auth, admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid order ID" });
  }
  const { error, value } = Joi.object({
    status: Joi.string().valid("pending", "paid", "cancelled").required(),
  }).validate(req.body);
  if (error) return res.status(400).json({ message: "Invalid order status" });
  const order = await updateOrderStatus(req.params.id, value.status);
  if (!order) return res.status(404).json({ message: "Order not found" });
  await order.populate("user", "name email");
  await recordActivity(req, {
    action: "order.status_updated",
    entity: "Order",
    entityId: order._id,
    details: { status: order.status },
  });
  return res.json(order);
});

module.exports = router;
