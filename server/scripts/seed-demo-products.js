require("dotenv").config();
const mongoose = require("mongoose");
const Category = require("../models/Category");
const Product = require("../models/Product");
const { PRODUCT_CATEGORIES } = require("../constants/productCategories");

const targetPerCategory = 6;
const demoNames = {
  keyboards: [
    "Mechanical Keyboard",
    "Wireless Keyboard",
    "Gaming Keyboard",
    "Compact Keyboard",
    "Ergonomic Keyboard",
    "Office Keyboard",
  ],
  mouse: [
    "Gaming Mouse",
    "Wireless Mouse",
    "Ergonomic Mouse",
    "Wired Mouse",
    "Travel Mouse",
    "Trackball Mouse",
  ],
  "headsets-headphones": [
    "Gaming Headset",
    "Wireless Headset",
    "Wired Headphones",
    "In-Ear Headphones",
    "Studio Headphones",
    "USB Headset",
  ],
  monitors: [
    "Gaming Monitor",
    "Office Monitor",
    "Portable Monitor",
    "Ultrawide Monitor",
    "4K Monitor",
    "Compact Monitor",
  ],
  "laptop-stands-cooling": [
    "Adjustable Laptop Stand",
    "Aluminum Laptop Stand",
    "Laptop Cooling Pad",
    "Foldable Laptop Stand",
    "Vertical Laptop Stand",
    "Laptop Riser",
  ],
  "mouse-pads-desk-mats": [
    "Gaming Mouse Pad",
    "Extended Desk Mat",
    "Compact Mouse Pad",
    "Textured Desk Mat",
    "Wrist-Support Mouse Pad",
    "Large Desk Mat",
  ],
  "webcams-microphones": [
    "USB Webcam",
    "Streaming Webcam",
    "Compact Webcam",
    "USB Microphone",
    "Desktop Microphone",
    "Clip-On Microphone",
  ],
  "speakers-audio": [
    "Desktop Speakers",
    "Compact Speakers",
    "USB Speakers",
    "Bluetooth Speakers",
    "Soundbar",
    "Monitor Speakers",
  ],
  "cables-adapters": [
    "HDMI Cable",
    "DisplayPort Cable",
    "USB-C Cable",
    "USB Adapter",
    "HDMI Adapter",
    "Power Cable",
  ],
  "usb-hubs-connectivity": [
    "USB Hub",
    "USB-C Hub",
    "Desktop Docking Station",
    "Portable Docking Station",
    "USB Card Reader",
    "Network Adapter",
  ],
  "storage-memory": [
    "External SSD",
    "Portable Hard Drive",
    "USB Flash Drive",
    "RAM Module",
    "Memory Card",
    "External Storage Drive",
  ],
  "laptop-accessories": [
    "Laptop Bag",
    "Laptop Sleeve",
    "Laptop Charger",
    "Laptop Privacy Screen",
    "Laptop Cable Organizer",
    "Laptop Cleaning Kit",
  ],
};

const demoDescription =
  "DEMO CATALOG ENTRY ONLY. This is not a real product. Replace its details, image, price, and stock with verified information before selling.";

const seedDemoProducts = async () => {
  const applyChanges = process.argv.includes("--apply");
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not configured");

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 20000 });
  const [categories, products] = await Promise.all([
    Category.find({ slug: { $in: PRODUCT_CATEGORIES.map(({ slug }) => slug) } }).lean(),
    Product.find({ isActive: true }).select("category sku isDemo").lean(),
  ]);
  if (categories.length !== PRODUCT_CATEGORIES.length) {
    throw new Error("The twelve approved categories must exist before seeding demo products");
  }

  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));
  const productsByCategory = new Map();
  for (const product of products) {
    const key = String(product.category);
    productsByCategory.set(key, (productsByCategory.get(key) || 0) + 1);
  }

  const plans = [];
  for (const { slug } of PRODUCT_CATEGORIES) {
    const category = categoryBySlug.get(slug);
    const currentCount = productsByCategory.get(String(category._id)) || 0;
    if (currentCount > targetPerCategory) {
      throw new Error(`${category.name} already has ${currentCount} active products; refusing to remove catalog items`);
    }

    const needed = targetPerCategory - currentCount;
    const candidates = demoNames[slug].map((name, index) => ({
      name: `DEMO - ${name}`,
      sku: `DEMO-${slug.toUpperCase()}-${String(index + 1).padStart(2, "0")}`,
      category,
    })).filter(({ sku }) => !products.some((product) => product.sku === sku));
    if (candidates.length < needed) {
      throw new Error(`Not enough unused demo entries to fill ${category.name}`);
    }
    plans.push({
      category: category.name,
      currentCount,
      targetCount: targetPerCategory,
      additions: candidates.slice(0, needed),
    });
  }

  console.log(JSON.stringify({
    mode: applyChanges ? "apply" : "dry-run",
    targetProductsPerCategory: targetPerCategory,
    categories: plans.map(({ category, currentCount, targetCount, additions }) => ({
      category,
      currentCount,
      targetCount,
      demoProductsToAdd: additions.map(({ name }) => name),
    })),
    imageHandling: "No image URLs are invented; the storefront uses its labeled category placeholder.",
    purchaseHandling: "Demo items have zero stock and are blocked by checkout.",
  }, null, 2));
  if (!applyChanges) return;

  for (const { additions } of plans) {
    for (const { name, sku, category } of additions) {
      await Product.create({
        name,
        description: demoDescription,
        brand: "DEMO",
        sku,
        price: 0,
        discount: 0,
        category: category._id,
        image: "",
        images: [],
        stock: 0,
        isActive: true,
        isDemo: true,
        specifications: {},
      });
    }
  }

  const counts = await Product.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: "$category", count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map(({ _id, count }) => [String(_id), count]));
  const finalCounts = PRODUCT_CATEGORIES.map(({ name, slug }) => ({
    category: name,
    activeProducts: countById.get(String(categoryBySlug.get(slug)._id)) || 0,
  }));
  if (finalCounts.some(({ activeProducts }) => activeProducts !== targetPerCategory)) {
    throw new Error("Demo catalog did not reach the requested product count");
  }

  console.log(JSON.stringify({
    result: "complete",
    categories: finalCounts,
    demoProductsAdded: plans.reduce((sum, { additions }) => sum + additions.length, 0),
  }, null, 2));
};

seedDemoProducts()
  .catch((error) => {
    console.error("Demo catalog seeding failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
