const Category = require("../models/Category");
const Product = require("../models/Product");
const mongoose = require("mongoose");
const { PRODUCT_CATEGORY_SLUGS } = require("../constants/productCategories");

const listCategories = async (_req, res, next) => {
  try {
    const [categories, counts] = await Promise.all([
      Category.find({
        slug: { $in: PRODUCT_CATEGORY_SLUGS },
        isActive: true,
      }).sort({ sortOrder: 1 }).lean(),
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
    return next(error);
  }
};

const getCategory = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid category ID" });
    }
    const category = await Category.findOne({
      _id: req.params.id,
      slug: { $in: PRODUCT_CATEGORY_SLUGS },
      isActive: true,
    });
    if (!category) return res.status(404).json({ message: "Category not found" });
    return res.json(category);
  } catch (error) {
    return next(error);
  }
};

module.exports = { listCategories, getCategory };
