const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const Joi = require("joi");
const User = require("../models/User");
const Order = require("../models/Order");
const LoginEvent = require("../models/LoginEvent");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const mongoose = require("mongoose");
const recordActivity = require("../services/auditLog");
const { clearSessionCookie, setSessionCookie } = require("../config/session");
const {
  isEmailConfigured,
  sendPasswordResetEmail,
} = require("../services/passwordResetEmail");

const router = express.Router();

const passwordSchema = Joi.string()
  .min(10)
  .max(128)
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/)
  .messages({
    "string.pattern.base":
      "Password must include uppercase and lowercase letters, a number, and a symbol",
    "string.min": "Password must be at least 10 characters",
  });

const registrationSchema = Joi.object({
  name: Joi.string().trim().min(1).max(160).required(),
  email: Joi.string().trim().email().max(254).required(),
  phone: Joi.string()
    .trim()
    .pattern(/^\+?[0-9\s().-]{7,40}$/)
    .required()
    .messages({ "string.pattern.base": "Enter a valid phone number" }),
  password: passwordSchema.required(),
  confirmPassword: Joi.any().valid(Joi.ref("password")).required().messages({
    "any.only": "Passwords do not match",
  }),
});

const loginSchema = Joi.object({
  email: Joi.string().trim().email().max(254).required(),
  password: Joi.string().min(1).max(128).required(),
  rememberMe: Joi.boolean().default(false),
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().email().max(254).required(),
});

const resetPasswordSchema = Joi.object({
  token: Joi.string().hex().length(64).required(),
  password: passwordSchema.required(),
  confirmPassword: Joi.any().valid(Joi.ref("password")).required().messages({
    "any.only": "Passwords do not match",
  }),
});

router.post("/register", async (req, res) => {
  try {
    const { error, value } = registrationSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      return res.status(400).json({
        message: error.details.map((detail) => detail.message).join(", "),
      });
    }
    const { name, email, phone, password } = value;

    const normalizedEmail = email.toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: "Email already registered" });
    }
    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email: normalizedEmail,
      phone,
      password: hashedPassword,
      role: "customer",
    });
    try {
      await recordActivity(req, {
        action: "user.registered",
        entity: "User",
        entityId: user._id,
        actorId: user._id,
      });
    } catch (activityError) {
      console.error("Registration activity logging failed:", activityError.message);
    }

    return res.status(201).json({
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Email already registered" });
    }
    console.error("Registration failed:", error.message);
    return res.status(500).json({ message: "Failed to register user" });
  }
});

const authenticateLogin = async (req, res, adminOnly = false) => {
  try {
    const { error, value } = loginSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      return res.status(400).json({
        message: error.details.map((detail) => detail.message).join(", "),
      });
    }
    const { email, password, rememberMe } = value;

    const normalizedEmail = email.toLowerCase();
    const user = await User.findOne({ email: normalizedEmail })
      .select("+password +tokenVersion");
    const isMatch = user
      ? await bcrypt.compare(password, user.password)
      : false;
    const validAccount = user && isMatch && user.isActive !== false;
    const unauthorizedRole = validAccount && adminOnly && user.role !== "admin";
    const status = validAccount && !unauthorizedRole ? "success" : "failed";
    const reason = !user || !isMatch
      ? "invalid_credentials"
      : user.isActive === false
        ? "inactive_account"
        : unauthorizedRole
          ? "unauthorized_role"
          : "success";

    await LoginEvent.create({
      user: user?._id || null,
      email: normalizedEmail,
      status,
      reason,
      ipAddress: req.ip || "",
      userAgent: String(req.get("user-agent") || "").slice(0, 500),
    });

    if (status === "failed") {
      if (user && user.isActive === false) {
        return res.status(403).json({ message: "Account is disabled" });
      }
      if (unauthorizedRole) {
        return res.status(403).json({ message: "Administrator access required" });
      }
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      {
        id: user._id,
        tokenVersion: user.tokenVersion || 0,
      },
      process.env.JWT_SECRET,
      { expiresIn: rememberMe ? "7d" : "1h" },
    );
    setSessionCookie(res, token, rememberMe);
    try {
      await recordActivity(req, {
        action: "user.login",
        entity: "User",
        entityId: user._id,
        actorId: user._id,
      });
    } catch (activityError) {
      console.error("Login activity logging failed:", activityError.message);
    }

    return res.json({ message: "Logged in" });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ message: "Failed to login" });
  }
};

router.post("/login", (req, res) => authenticateLogin(req, res));
router.post("/admin/login", (req, res) => authenticateLogin(req, res, true));

router.get("/me", auth, (req, res) => {
  res.json({
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    phone: req.user.phone,
    role: req.user.role,
    isActive: req.user.isActive,
  });
});

router.post(
  "/logout",
  (_req, res, next) => {
    clearSessionCookie(res);
    return next();
  },
  auth,
  async (req, res) => {
  try {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    try {
      await recordActivity(req, {
        action: "user.logout",
        entity: "User",
        entityId: req.user._id,
      });
    } catch (activityError) {
      console.error("Logout activity logging failed:", activityError.message);
    }
    return res.json({ message: "Logged out" });
  } catch (error) {
    console.error("Logout failed:", error.message);
    return res.status(500).json({ message: "Could not end the session" });
  }
  },
);

router.post("/forgot-password", async (req, res) => {
  const { error, value } = forgotPasswordSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    return res.status(400).json({
      message: error.details.map((detail) => detail.message).join(", "),
    });
  }
  if (!isEmailConfigured()) {
    return res.status(503).json({
      message: "Password reset email is not configured. Contact the store administrator.",
    });
  }

  try {
    const user = await User.findOne({ email: value.email.toLowerCase() });
    if (user) {
      const resetToken = crypto.randomBytes(32).toString("hex");
      user.passwordResetTokenHash = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");
      user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      const resetUrl = new URL(
        "/reset-password",
        process.env.FRONTEND_URL || "http://localhost:5173",
      );
      resetUrl.searchParams.set("token", resetToken);
      try {
        await sendPasswordResetEmail(user.email, resetUrl.toString());
      } catch (emailError) {
        user.passwordResetTokenHash = null;
        user.passwordResetExpires = null;
        await user.save();
        console.error("Password reset email delivery failed:", emailError.message);
      }
    }

    return res.status(202).json({
      message: "If an account exists for that email, password reset instructions will be sent.",
    });
  } catch (requestError) {
    console.error("Password reset request failed:", requestError.message);
    return res.status(500).json({ message: "Could not process password reset request" });
  }
});

router.post("/reset-password", async (req, res) => {
  const { error, value } = resetPasswordSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    return res.status(400).json({
      message: error.details.map((detail) => detail.message).join(", "),
    });
  }

  try {
    const tokenHash = crypto
      .createHash("sha256")
      .update(value.token)
      .digest("hex");
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    }).select("+password +tokenVersion");
    if (!user) {
      return res.status(400).json({ message: "Reset link is invalid or expired" });
    }

    user.password = await bcrypt.hash(value.password, 12);
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    return res.json({ message: "Password reset successfully. Please sign in." });
  } catch (requestError) {
    console.error("Password reset failed:", requestError.message);
    return res.status(500).json({ message: "Could not reset password" });
  }
});

router.get("/", auth, admin, async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;
    const filter = {};
    if (req.query.q) {
      const escaped = String(req.query.q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }
    const [items, total] = await Promise.all([
      User.find(filter).select("name email role isActive createdAt updatedAt")
        .sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    return res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("User listing failed:", error.message);
    return res.status(500).json({ message: "Could not retrieve users" });
  }
});

router.get("/:id", auth, admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }
  const user = await User.findById(req.params.id)
    .select("name email role isActive createdAt updatedAt");
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.json(user);
});

router.put("/:id", auth, admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }
  const { error, value } = Joi.object({
    name: Joi.string().trim().min(1).max(160),
    role: Joi.string().valid("customer", "admin"),
    isActive: Joi.boolean(),
  }).min(1).validate(req.body, { stripUnknown: true });
  if (error) return res.status(400).json({ message: "Invalid user update" });

  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ message: "User not found" });
  if (String(target._id) === String(req.user._id) &&
      ((value.role && value.role !== "admin") || value.isActive === false)) {
    return res.status(400).json({ message: "You cannot disable or demote your own account" });
  }
  const removesAdmin = target.role === "admin" &&
    ((value.role && value.role !== "admin") || value.isActive === false);
  if (removesAdmin && target.isActive !== false) {
    const activeAdmins = await User.countDocuments({
      role: "admin",
      isActive: { $ne: false },
    });
    if (activeAdmins <= 1) {
      return res.status(400).json({ message: "At least one active admin is required" });
    }
  }

  Object.assign(target, value);
  await target.save();
  await recordActivity(req, {
    action: "user.updated",
    entity: "User",
    entityId: target._id,
  });
  return res.json({
    id: target._id,
    name: target.name,
    email: target.email,
    role: target.role,
    isActive: target.isActive !== false,
  });
});

router.delete("/:id", auth, admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }
  if (String(req.params.id) === String(req.user._id)) {
    return res.status(400).json({ message: "You cannot delete your own account" });
  }
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ message: "User not found" });

  if (target.role === "admin" && target.isActive !== false) {
    const activeAdmins = await User.countDocuments({
      role: "admin",
      isActive: { $ne: false },
    });
    if (activeAdmins <= 1) {
      return res.status(400).json({ message: "At least one active admin is required" });
    }
  }
  if (await Order.exists({ user: target._id })) {
    return res.status(409).json({
      message: "This account has order history; disable it instead of deleting it",
    });
  }

  await User.findByIdAndDelete(target._id);
  await recordActivity(req, {
    action: "user.deleted",
    entity: "User",
    entityId: target._id,
  });
  return res.json({ message: "User deleted" });
});

module.exports = router;
