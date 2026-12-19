require("dotenv").config();
const mongoose = require("mongoose");
const Category = require("../models/Category");
const Product = require("../models/Product");
const {
  PRODUCT_CATEGORIES,
  PRODUCT_CATEGORY_SLUGS,
} = require("../constants/productCategories");

const classificationRules = [
  ["keyboards", /\bkeyboards?\b/i],
  ["mouse-pads-desk-mats", /\b(?:mouse[\s-]?pads?|desk mats?)\b/i],
  ["mouse", /\bmouse\b/i],
  ["headsets-headphones", /\b(?:headsets?|headphones?|earphones?)\b/i],
  ["monitors", /\bmonitors?\b/i],
  ["laptop-stands-cooling", /\b(?:laptop stands?|laptop risers?|cooling pads?|laptop coolers?)\b/i],
  ["webcams-microphones", /\b(?:webcams?|microphones?)\b/i],
  ["speakers-audio", /\b(?:speakers?|soundbars?|audio)\b/i],
  ["usb-hubs-connectivity", /\b(?:usb(?:-c)? hubs?|hubs?|docking stations?|card readers?|network adapters?)\b/i],
  ["storage-memory", /\b(?:ssds?|solid.state drives?|hard drives?|ram|memory cards?|flash drives?|storage)\b/i],
  ["cables-adapters", /\b(?:cables?|adapters?|hdmi|displayport)\b/i],
  ["laptop-accessories", /\b(?:laptop bags?|laptop backpacks?|laptop sleeves?|laptop chargers?|notebook chargers?|privacy screens?)\b/i],
];

const classifyProduct = (product, currentCategorySlug) => {
  const text = `${product.name || ""} ${product.description || ""} ${product.brand || ""}`;
  const match = classificationRules.find(([, pattern]) => pattern.test(text));
  if (match) return match[0];
  if (PRODUCT_CATEGORY_SLUGS.includes(currentCategorySlug)) return currentCategorySlug;
  if (currentCategorySlug === "audio") return "speakers-audio";
  return null;
};

const planMigration = (categories, products) => {
  const categoryById = new Map(categories.map((category) => [String(category._id), category]));
  return products.map((product) => {
    const sourceCategory = categoryById.get(String(product.category));
    return {
      product,
      sourceCategory,
      targetSlug: classifyProduct(product, sourceCategory?.slug),
    };
  });
};

const migrate = async () => {
  const applyChanges = process.argv.includes("--apply");
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not configured");
  }

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 20000 });
  const database = mongoose.connection.db;
  const categories = database.collection(Category.collection.name);
  const products = database.collection(Product.collection.name);
  const archivedProducts = database.collection("archivedproducts");

  const [existingCategories, existingProducts] = await Promise.all([
    categories.find({}).toArray(),
    products.find({}).toArray(),
  ]);
  const plan = planMigration(existingCategories, existingProducts);
  const approvedSlugs = new Set(PRODUCT_CATEGORY_SLUGS);
  const categorySlugsToRemove = existingCategories
    .filter((category) => !approvedSlugs.has(category.slug))
    .map(({ slug, name }) => ({ slug: slug || "", name }));
  const report = {
    mode: applyChanges ? "apply" : "dry-run",
    currentCategoryCount: existingCategories.length,
    approvedCategoryCount: PRODUCT_CATEGORIES.length,
    productsToReassign: plan
      .filter(({ targetSlug, sourceCategory }) => targetSlug && targetSlug !== sourceCategory?.slug)
      .map(({ product, sourceCategory, targetSlug }) => ({
        name: product.name,
        from: sourceCategory?.name || "Uncategorized",
        to: PRODUCT_CATEGORIES.find(({ slug }) => slug === targetSlug)?.name,
      })),
    productsToArchive: plan
      .filter(({ targetSlug }) => !targetSlug)
      .map(({ product, sourceCategory }) => ({
        name: product.name,
        formerCategory: sourceCategory?.name || "Uncategorized",
      })),
    unrelatedCategoriesToRemove: categorySlugsToRemove,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!applyChanges) return;

  for (const definition of PRODUCT_CATEGORIES) {
    await categories.updateOne(
      { slug: definition.slug },
      {
        $set: { ...definition, isActive: true },
        $setOnInsert: { image: "" },
        $unset: { subcategories: "" },
      },
      { upsert: true },
    );
  }

  const approvedCategories = await categories
    .find({ slug: { $in: PRODUCT_CATEGORY_SLUGS } })
    .toArray();
  const categoryBySlug = new Map(
    approvedCategories.map((category) => [category.slug, category]),
  );
  if (categoryBySlug.size !== PRODUCT_CATEGORIES.length) {
    throw new Error("Could not establish all twelve approved categories");
  }

  let archivedCount = 0;
  for (const { product, sourceCategory, targetSlug } of plan) {
    if (targetSlug) {
      const target = categoryBySlug.get(targetSlug);
      if (!target) throw new Error(`Missing approved category: ${targetSlug}`);
      await products.updateOne(
        { _id: product._id },
        { $set: { category: target._id }, $unset: { subcategory: "" } },
      );
      continue;
    }

    const { category: _category, subcategory: _subcategory, ...productData } = product;
    await archivedProducts.replaceOne(
      { _id: product._id },
      {
        ...productData,
        formerCategory: sourceCategory
          ? {
            id: sourceCategory._id,
            name: sourceCategory.name,
            slug: sourceCategory.slug,
          }
          : null,
        archivedAt: new Date(),
        archiveReason: "No approved computer-accessory category fits this product.",
      },
      { upsert: true },
    );
    await products.deleteOne({ _id: product._id });
    archivedCount += 1;
  }

  const oldCategoryIds = existingCategories
    .filter((category) => !approvedSlugs.has(category.slug))
    .map(({ _id }) => _id);
  if (oldCategoryIds.length) {
    const remainingReferences = await products.countDocuments({
      category: { $in: oldCategoryIds },
    });
    if (remainingReferences) {
      throw new Error("Old categories are still referenced by product records");
    }
  }
  await categories.deleteMany({ slug: { $nin: PRODUCT_CATEGORY_SLUGS } });
  await categories.updateMany(
    {},
    { $unset: { subcategories: "" } },
  );

  const [finalCategories, invalidProducts, activeCounts] = await Promise.all([
    categories.find({}).sort({ sortOrder: 1 }).toArray(),
    products.countDocuments({
      category: { $nin: approvedCategories.map(({ _id }) => _id) },
    }),
    products.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
    ]).toArray(),
  ]);
  if (finalCategories.length !== PRODUCT_CATEGORIES.length || invalidProducts > 0) {
    throw new Error("Post-migration catalog validation failed");
  }

  const countById = new Map(activeCounts.map(({ _id, count }) => [String(_id), count]));
  console.log(JSON.stringify({
    result: "complete",
    categories: finalCategories.map(({ name, _id }) => ({
      name,
      activeProductCount: countById.get(String(_id)) || 0,
    })),
    productsArchived: archivedCount,
    productsWithInvalidCategory: invalidProducts,
    archivedProductsCollection: "archivedproducts",
  }, null, 2));
};

migrate()
  .catch((error) => {
    console.error("Catalog migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
