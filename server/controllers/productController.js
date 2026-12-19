const Product = require("../models/Product");
const Category = require("../models/Category");
const mongoose = require("mongoose");
const recordActivity = require("../services/auditLog");
const Joi = require("joi");
const { PRODUCT_CATEGORY_SLUGS } = require("../constants/productCategories");

const listPublicProducts = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
    const activeCategoryIds = await Category.find({
      isActive: true,
      slug: { $in: PRODUCT_CATEGORY_SLUGS },
    }).distinct("_id");
    const filter = { isActive: true, category: { $in: activeCategoryIds } };
    if (req.query.category && mongoose.isValidObjectId(req.query.category)) {
      filter.category = activeCategoryIds.some((id) => String(id) === String(req.query.category))
        ? req.query.category
        : { $in: [] };
    }
    if (req.query.q) {
      const escaped = String(req.query.q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
        { brand: { $regex: escaped, $options: "i" } },
      ];
    }
    const allowedSort = ["name", "price", "createdAt"];
    const sortField = allowedSort.includes(req.query.sort) ? req.query.sort : "createdAt";
    const sort = { [sortField]: req.query.order === "asc" ? 1 : -1 };
    const [items, total] = await Promise.all([
      Product.find(filter).populate("category", "name slug isActive")
        .sort(sort).skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    next(error);
  }
};

const getPublicProduct = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }
    const product = await Product.findOne({
      _id: req.params.id,
      isActive: true,
    }).populate("category", "name slug isActive");
    if (!product) return res.status(404).json({ message: "Product not found" });
    if (
      product.category?.isActive !== true
      || !PRODUCT_CATEGORY_SLUGS.includes(product.category.slug)
    ) {
      return res.status(404).json({ message: "Product not found" });
    }
    return res.json(product);
  } catch (error) {
    return next(error);
  }
};

const productSchema = Joi.object({
  name: Joi.string().trim().min(1).max(160).required(),
  description: Joi.string().trim().min(1).max(5000).required(),
  brand: Joi.string().trim().max(120).allow("").default(""),
  sku: Joi.string().trim().uppercase().max(80).allow(""),
  price: Joi.number().min(0).required(),
  discount: Joi.number().min(0).max(100).default(0),
  category: Joi.string().hex().length(24).required(),
  image: Joi.alternatives().try(
    Joi.string().trim().uri({ scheme: ["http", "https"] }),
    Joi.string().pattern(/^\/uploads\/products\/[a-f0-9]{32}\.(jpg|png|webp)$/),
    Joi.string().valid(""),
  ).default(""),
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

const validateProduct = (req, res, next) => {
  const { error, value } = productSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    return res.status(400).json({
      message: error.details.map((detail) => detail.message).join(", "),
    });
  }
  req.body = value;
  req.clearSku = value.sku === "";
  if (!req.body.sku) delete req.body.sku;
  return next();
};

const createProduct = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      _id: req.body.category,
      slug: { $in: PRODUCT_CATEGORY_SLUGS },
      isActive: true,
    });
    if (!category) {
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
    return next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }
    const category = await Category.findOne({
      _id: req.body.category,
      slug: { $in: PRODUCT_CATEGORY_SLUGS },
      isActive: true,
    });
    if (!category) {
      return res.status(400).json({ message: "Choose one of the approved product categories" });
    }
    const update = { ...req.body };
    if (req.clearSku) update.$unset = { sku: 1 };
    const product = await Product.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!product) return res.status(404).json({ message: "Product not found" });
    await recordActivity(req, {
      action: "product.updated",
      entity: "Product",
      entityId: product._id,
      details: { name: product.name },
    });
    return res.json(product);
  } catch (error) {
    return next(error);
  }
};

const deleteProduct = async (req, res, next) => {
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
    return next(error);
  }
};

module.exports = {
  listPublicProducts,
  getPublicProduct,
  validateProduct,
  createProduct,
  updateProduct,
  deleteProduct,
};
