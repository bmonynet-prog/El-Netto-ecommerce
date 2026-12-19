const express = require("express");
const Joi = require("joi");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const ActivityLog = require("../models/ActivityLog");
const Category = require("../models/Category");
const LoginEvent = require("../models/LoginEvent");
const Order = require("../models/Order");
const Payment = require("../models/Payment");
const Product = require("../models/Product");
const User = require("../models/User");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const recordActivity = require("../services/auditLog");
const updateOrderStatus = require("../services/updateOrderStatus");
const { PRODUCT_CATEGORY_SLUGS } = require("../constants/productCategories");

const router = express.Router();

router.use(auth, admin);

const productImageDir = path.join(__dirname, "..", "uploads", "products");
fs.mkdirSync(productImageDir, { recursive: true });

const imageExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const productImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, productImageDir),
    filename: (_req, file, callback) =>
      callback(null, `${crypto.randomBytes(16).toString("hex")}${imageExtensions[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!imageExtensions[file.mimetype]) {
      const error = new Error("Product image must be a JPEG, PNG, or WebP file");
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

const parseProductForm = (req, res, next) => {
  productImageUpload.fields([
    { name: "imageFile", maxCount: 1 },
    { name: "imageFiles", maxCount: 6 },
  ])(req, res, (error) => {
    if (error) return next(error);
    const files = Object.values(req.files || {}).flat();
    try {
      if (typeof req.body.images === "string") {
        req.body.images = JSON.parse(req.body.images);
      }
      if (typeof req.body.specifications === "string") {
        req.body.specifications = JSON.parse(req.body.specifications);
      }
    } catch {
      const parseError = new Error("Images and specifications must contain valid JSON");
      parseError.status = 400;
      return removeUploadedImage(req).then(() => next(parseError));
    }
    if (files.length > 6) {
      const limitError = new Error("A product can have up to six images");
      limitError.status = 400;
      removeUploadedImage(req).then(() => next(limitError));
      return;
    }
    if (files.length) {
      const existingImages = Array.isArray(req.body.images) ? req.body.images : [];
      if (req.body.image && !existingImages.includes(req.body.image)) {
        existingImages.unshift(req.body.image);
      }
      if (existingImages.length + files.length > 6) {
        const limitError = new Error("A product can have up to six images");
        limitError.status = 400;
        removeUploadedImage(req).then(() => next(limitError));
        return;
      }
      req.body.images = [
        ...existingImages,
        ...files.map((file) => `/uploads/products/${file.filename}`),
      ];
      if (!req.body.image || !existingImages.length) {
        req.body.image = req.body.images[0] || "";
      }
    }
    return next();
  });
};

const removeUploadedImage = async (req) => {
  const files = Object.values(req.files || {}).flat();
  for (const file of files) {
    try {
      await fs.promises.rm(path.join(productImageDir, file.filename), {
        force: true,
      });
    } catch (error) {
      console.error("Could not remove unreferenced product image:", error.message);
    }
  }
};

const pagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

const listSort = (query, allowed, fallback = "createdAt") => {
  const field = allowed.includes(query.sort) ? query.sort : fallback;
  const direction = query.order === "asc" ? 1 : -1;
  return field === "createdAt"
    ? { createdAt: direction, _id: direction }
    : { [field]: direction, createdAt: -1, _id: -1 };
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sendPage = (res, items, total, page, limit) =>
  res.json({ items, total, page, pages: Math.ceil(total / limit) });

router.get("/categories", async (_req, res) => {
  try {
    const [categories, counts] = await Promise.all([
      Category.find({ slug: { $in: PRODUCT_CATEGORY_SLUGS } })
        .sort({ sortOrder: 1 }).lean(),
      Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
    ]);
    const countById = new Map(counts.map(({ _id, count }) => [String(_id), count]));
    return res.json(categories.map((category) => ({
      ...category,
      productCount: countById.get(String(category._id)) || 0,
    })));
  } catch (error) {
    return handleError(res, error);
  }
});

const productSchema = Joi.object({
  name: Joi.string().trim().min(1).max(160).required(),
  description: Joi.string().trim().min(1).max(5000).required(),
  brand: Joi.string().trim().max(120).allow("").default(""),
  sku: Joi.string().trim().uppercase().max(80).allow(""),
  price: Joi.number().min(0).required(),
  discount: Joi.number().min(0).max(100).default(0),
  category: Joi.string().hex().length(24).required(),
  image: Joi.alternatives()
    .try(
      Joi.string().trim().uri({ scheme: ["http", "https"] }),
      Joi.string().pattern(/^\/uploads\/products\/[a-f0-9]{32}\.(jpg|png|webp)$/),
      Joi.string().valid(""),
    )
    .default(""),
  images: Joi.array().items(Joi.alternatives().try(
    Joi.string().trim().uri({ scheme: ["http", "https"] }),
    Joi.string().pattern(/^\/uploads\/products\/[a-f0-9]{32}\.(jpg|png|webp)$/),
  )).max(6).default([]),
  rating: Joi.number().min(0).max(5).allow(null),
  ratingCount: Joi.number().integer().min(0).default(0),
  specifications: Joi.object().unknown(true).default({}),
  stock: Joi.number().integer().min(0).required(),
  isActive: Joi.boolean().default(true),
  isDemo: Joi.boolean().default(false),
});

const validateProduct = async (req, res, next) => {
  const { error, value } = productSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    await removeUploadedImage(req);
    return res.status(400).json({
      message: error.details.map((detail) => detail.message).join(", "),
    });
  }
  req.body = value;
  req.clearSku = value.sku === "";
  req.clearSku = req.body.sku === "";
  if (!req.body.sku) delete req.body.sku;
  return next();
};

const handleError = (res, error) => {
  if (error.status) {
    return res.status(error.status).json({ message: error.message });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: "A record with that value already exists" });
  }
  return res.status(500).json({ message: "The admin request failed" });
};

router.get("/overview", async (_req, res) => {
  try {
    const [products, users, orders, categories, lowStock, revenue, recentOrders,
      recentActivity, recentLogins] =
      await Promise.all([
        Product.countDocuments(),
        User.countDocuments({ role: "customer" }),
        Order.countDocuments(),
        Category.countDocuments(),
        Product.countDocuments({ isActive: true, stock: { $lte: 10 } }),
        Order.aggregate([
          { $match: { status: "paid" } },
          { $group: { _id: null, total: { $sum: "$total" } } },
        ]),
        Order.find().populate("user", "name email")
          .populate("payment", "method status amount")
          .sort({ createdAt: -1 }).limit(8),
        ActivityLog.find().sort({ createdAt: -1 }).limit(8).populate("actor", "name email"),
        LoginEvent.find().sort({ createdAt: -1 }).limit(8).populate("user", "name email"),
      ]);
    return res.json({
      stats: {
        products,
        customers: users,
        orders,
        pendingOrders: await Order.countDocuments({ status: "pending" }),
        categories,
        lowStock,
        revenue: revenue[0]?.total || 0,
      },
      recentOrders,
      recentActivity,
      recentLogins,
    });
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/products", async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (req.query.q) {
      const query = escapeRegex(String(req.query.q).slice(0, 100));
      filter.$or = [
        { name: { $regex: query, $options: "i" } },
        { description: { $regex: query, $options: "i" } },
        { brand: { $regex: query, $options: "i" } },
        { sku: { $regex: query, $options: "i" } },
      ];
    }
    if (req.query.status === "active") filter.isActive = true;
    if (req.query.status === "inactive") filter.isActive = false;
    if (req.query.lowStock === "true") {
      filter.isActive = true;
      filter.stock = { $lte: 10 };
    }
    if (req.query.category && mongoose.isValidObjectId(req.query.category)) {
      filter.category = req.query.category;
    }
    const [items, total] = await Promise.all([
      Product.find(filter)
        .populate("category", "name slug")
        .sort(listSort(req.query, ["name", "price", "stock", "createdAt"]))
        .skip(skip)
        .limit(limit),
      Product.countDocuments(filter),
    ]);
    return sendPage(res, items, total, page, limit);
  } catch (error) {
    return handleError(res, error);
  }
});

router.post("/products", parseProductForm, validateProduct, async (req, res) => {
  try {
    const category = await Category.findOne({
      _id: req.body.category,
      slug: { $in: PRODUCT_CATEGORY_SLUGS },
      isActive: true,
    });
    if (!category) {
      await removeUploadedImage(req);
      return res.status(400).json({ message: "Choose one of the approved product categories" });
    }
    const product = await Product.create(req.body);
    await recordActivity(req, {
      action: "product.created",
      entity: "Product",
      entityId: product._id,
      details: { name: product.name },
    });
    return res.status(201).json(product);
  } catch (error) {
    await removeUploadedImage(req);
    return handleError(res, error);
  }
});

router.patch("/products/:id", parseProductForm, validateProduct, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      await removeUploadedImage(req);
      return res.status(400).json({ message: "Invalid product ID" });
    }
    const category = await Category.findOne({
      _id: req.body.category,
      slug: { $in: PRODUCT_CATEGORY_SLUGS },
      isActive: true,
    });
    if (!category) {
      await removeUploadedImage(req);
      return res.status(400).json({ message: "Choose one of the approved product categories" });
    }
    const update = { ...req.body };
    if (req.clearSku) update.$unset = { sku: 1 };
    const product = await Product.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!product) {
      await removeUploadedImage(req);
      return res.status(404).json({ message: "Product not found" });
    }
    await recordActivity(req, {
      action: "product.updated",
      entity: "Product",
      entityId: product._id,
      details: { name: product.name },
    });
    return res.json(product);
  } catch (error) {
    await removeUploadedImage(req);
    return handleError(res, error);
  }
});

router.delete("/products/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    await recordActivity(req, {
      action: "product.deleted",
      entity: "Product",
      entityId: product._id,
      details: { name: product.name },
    });
    return res.json({ message: "Product deleted" });
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/users", async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (req.query.q) {
      const query = escapeRegex(String(req.query.q).slice(0, 100));
      filter.$or = [
        { name: { $regex: query, $options: "i" } },
        { email: { $regex: query, $options: "i" } },
      ];
    }
    if (["customer", "admin"].includes(req.query.role)) filter.role = req.query.role;
    if (req.query.status === "active") filter.isActive = { $ne: false };
    if (req.query.status === "disabled") filter.isActive = false;
    const [items, total] = await Promise.all([
      User.find(filter).select("name email phone role isActive createdAt updatedAt")
        .sort(listSort(req.query, ["name", "email", "createdAt"])).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    return sendPage(res, items, total, page, limit);
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/users/:id/orders", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid customer ID" });
  }
  try {
    const customer = await User.findById(req.params.id)
      .select("name email phone role isActive createdAt");
    if (!customer || customer.role !== "customer") {
      return res.status(404).json({ message: "Customer not found" });
    }
    const orders = await Order.find({ user: customer._id })
      .sort({ createdAt: -1 })
      .select("reference items total status paymentProof payment shipping createdAt")
      .populate("payment", "method status amount");
    return res.json({ customer, orders });
  } catch (error) {
    return handleError(res, error);
  }
});

router.patch("/users/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const schema = Joi.object({
      role: Joi.string().valid("customer", "admin"),
      isActive: Joi.boolean(),
    }).min(1);
    const { error, value } = schema.validate(req.body, { stripUnknown: true });
    if (error) return res.status(400).json({ message: "Provide a valid role or active status" });

    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: "User not found" });
    const disablesSelf = String(target._id) === String(req.user._id) &&
      ((value.role && value.role !== "admin") || value.isActive === false);
    if (disablesSelf) {
      return res.status(400).json({ message: "You cannot disable or demote your own account" });
    }
    const removesAdmin = target.role === "admin" &&
      ((value.role && value.role !== "admin") || value.isActive === false);
    if (removesAdmin) {
      const activeAdmins = await User.countDocuments({
        role: "admin",
        isActive: { $ne: false },
      });
      if (target.isActive !== false && activeAdmins <= 1) {
        return res.status(400).json({ message: "At least one active admin is required" });
      }
    }

    Object.assign(target, value);
    await target.save();
    await recordActivity(req, {
      action: "user.updated",
      entity: "User",
      entityId: target._id,
      details: { role: target.role, isActive: target.isActive },
    });
    return res.json({
      id: target._id,
      name: target.name,
      email: target.email,
      role: target.role,
      isActive: target.isActive !== false,
    });
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/orders", async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (["pending", "paid", "cancelled"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.q) {
      const query = escapeRegex(String(req.query.q).slice(0, 100));
      const matchingUsers = await User.find({
        $or: [
          { name: { $regex: query, $options: "i" } },
          { email: { $regex: query, $options: "i" } },
        ],
      }).select("_id");
      filter.$or = [
        { reference: { $regex: query, $options: "i" } },
        { "shipping.fullName": { $regex: query, $options: "i" } },
        { user: { $in: matchingUsers.map(({ _id }) => _id) } },
      ];
    }
    const [items, total] = await Promise.all([
      Order.find(filter).populate("user", "name email")
        .populate("payment", "method status amount")
        .sort(listSort(req.query, ["createdAt", "total", "status"])).skip(skip).limit(limit),
      Order.countDocuments(filter),
    ]);
    return sendPage(res, items, total, page, limit);
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/orders/:id/payment-proof", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid order ID" });
  }
  try {
    const [order, payment] = await Promise.all([
      Order.findById(req.params.id).select("paymentProof"),
      Payment.findOne({ order: req.params.id }).select("proof"),
    ]);
    if (!order) return res.status(404).json({ message: "Order not found" });
    const proof = payment?.proof || order.paymentProof;
    if (!proof) return res.status(404).json({ message: "Payment proof not found" });
    const filePath = path.join(
      __dirname,
      "..",
      "uploads",
      payment?.proof ? "payments" : "",
      path.basename(proof),
    );
    return res.sendFile(filePath, (error) => {
      if (error && !res.headersSent) {
        res.status(error.code === "ENOENT" ? 404 : 500).json({
          message: error.code === "ENOENT" ? "Payment proof file not found" : "Could not read payment proof",
        });
      }
    });
  } catch (error) {
    return handleError(res, error);
  }
});

router.patch("/orders/:id", async (req, res) => {
  try {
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
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/login-history", async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (["success", "failed"].includes(req.query.status)) filter.status = req.query.status;
    const [items, total] = await Promise.all([
      LoginEvent.find(filter).populate("user", "name email")
        .sort(listSort(req.query, ["createdAt", "status", "email"])).skip(skip).limit(limit),
      LoginEvent.countDocuments(filter),
    ]);
    return sendPage(res, items, total, page, limit);
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/activity", async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const [items, total] = await Promise.all([
      ActivityLog.find().populate("actor", "name email")
        .sort(listSort(req.query, ["createdAt", "action", "entity"])).skip(skip).limit(limit),
      ActivityLog.countDocuments(),
    ]);
    return sendPage(res, items, total, page, limit);
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/admin-activities", async (req, res) => {
  const filter = {};
  if (req.query.action) {
    filter.action = { $regex: String(req.query.action).slice(0, 100), $options: "i" };
  }
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    ActivityLog.find(filter).populate("actor", "name email")
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    ActivityLog.countDocuments(filter),
  ]);
  return res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

module.exports = router;
