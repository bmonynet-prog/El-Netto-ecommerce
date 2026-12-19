// =============================================
// server.js - Main entry point for the backend API
// =============================================

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");

// Load environment variables from .env file
dotenv.config();

const app = express();

// ── Middleware ─────────────────────────────
app.use(
  cors({
    origin:
      process.env.NODE_ENV === "production"
        ? process.env.FRONTEND_URL
        : [
            "http://localhost:3000",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
          ],
    credentials: true,
  }),
);
app.use(helmet());
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  }),
);

// Parse incoming JSON request bodies
app.use(express.json());
app.use(
  "/uploads/products",
  express.static(path.join(__dirname, "uploads", "products")),
);

[
  ["/api/auth/register", 5],
  ["/api/auth/login", 10],
  ["/api/auth/admin/login", 10],
  ["/api/auth/forgot-password", 5],
  ["/api/auth/reset-password", 10],
].forEach(([route, limit]) => {
  app.use(
    route,
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit,
      standardHeaders: "draft-7",
      legacyHeaders: false,
    }),
  );
});

// ── Routes ────────────────────────────────
// Each file in /routes handles a group of related API endpoints
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/auth", require("./routes/userRoutes"));
app.use("/api/products", require("./routes/productRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/categories", require("./routes/categoryRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/logs", require("./routes/adminRoutes"));

// ── Health Check ──────────────────────────
// Visit http://localhost:5000/api/health to confirm the server is running
app.get("/api/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "database_unavailable",
    database: connected ? "connected" : "disconnected",
  });
});

// ── 404 Handler ───────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// ── Error Handler ─────────────────────────
// Catches any errors thrown in route handlers
app.use(errorHandler);

// ── Start Server ──────────────────────────
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }
    if (
      process.env.NODE_ENV === "production" &&
      process.env.JWT_SECRET.length < 32
    ) {
      throw new Error("JWT_SECRET must be at least 32 characters in production");
    }
    await connectDB();
    app.listen(PORT, () => {
      console.log(`\nServer running on http://localhost:${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exitCode = 1;
  }
};

startServer();

module.exports = app;
