const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    brand: { type: String, trim: true, maxlength: 120, default: "" },
    sku: { type: String, trim: true, uppercase: true, maxlength: 80 },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    discount: { type: Number, min: 0, max: 100, default: 0 },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    image: {
      type: String,
      default: "",
    },
    images: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    rating: { type: Number, min: 0, max: 5, default: null },
    ratingCount: { type: Number, min: 0, default: 0 },
    specifications: { type: mongoose.Schema.Types.Mixed, default: {} },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

productSchema.index({ sku: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Product", productSchema);
