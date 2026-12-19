require("dotenv").config();
const connectDB = require("../config/db");
const User = require("../models/User");

const promoteAdmin = async () => {
  const email = String(process.argv[2] || process.env.ADMIN_EMAIL || "")
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error("Provide an account email as an argument or set ADMIN_EMAIL");
  }

  await connectDB();
  const user = await User.findOneAndUpdate(
    { email },
    { role: "admin", isActive: true },
    { new: true, runValidators: true },
  );
  if (!user) {
    throw new Error("No registered account was found for that email");
  }
  console.log(`Admin role granted to ${user.email}`);
};

promoteAdmin()
  .catch((error) => {
    console.error("Admin promotion failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = require("mongoose");
    await mongoose.disconnect();
  });
