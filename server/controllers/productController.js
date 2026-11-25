const Product = require("../models/Product");

const listPublicProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ isActive: true }).populate(
      "category",
      "name slug",
    );
    res.json(products);
  } catch (error) {
    next(error);
  }
};

module.exports = { listPublicProducts };
