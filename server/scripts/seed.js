require("dotenv").config();
const connectDB = require("../config/db");
const Category = require("../models/Category");
const Product = require("../models/Product");

const seed = async () => {
  await connectDB();

  await Promise.all([Product.deleteMany(), Category.deleteMany()]);

  const categories = await Category.insertMany([
    { name: "Home", slug: "home" },
    { name: "Audio", slug: "audio" },
    { name: "Travel", slug: "travel" },
    { name: "Kitchen", slug: "kitchen" },
  ]);

  const categoryMap = Object.fromEntries(
    categories.map((category) => [category.slug, category._id]),
  );

  await Product.insertMany([
    {
      name: "Smart Desk Lamp",
      description: "A warm, adjustable desk lamp for focused everyday work.",
      price: 42,
      category: categoryMap.home,
      stock: 30,
    },
    {
      name: "Wireless Headphones",
      description: "Comfortable wireless headphones with clear everyday audio.",
      price: 89,
      category: categoryMap.audio,
      stock: 20,
    },
    {
      name: "Everyday Backpack",
      description: "A durable lightweight backpack for commuting and travel.",
      price: 58,
      category: categoryMap.travel,
      stock: 25,
    },
    {
      name: "Ceramic Cup Set",
      description: "A four-piece ceramic cup set for relaxed meals and drinks.",
      price: 24,
      category: categoryMap.kitchen,
      stock: 40,
    },
  ]);

  console.log("Seeded El Netto categories and products");
  process.exit(0);
};

seed().catch((error) => {
  console.error("Seed failed:", error.message);
  process.exit(1);
});
