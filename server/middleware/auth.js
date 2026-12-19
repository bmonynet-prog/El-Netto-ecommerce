const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { SESSION_COOKIE } = require("../config/session");

module.exports = async (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const cookie = (req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : cookie?.slice(SESSION_COOKIE.length + 1);

  if (!token) {
    const error = new Error("No token provided");
    error.status = 401;
    return next(error);
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select("+tokenVersion");
    if (!user) {
      const error = new Error("User not found");
      error.status = 401;
      return next(error);
    }
    if (user.isActive === false) {
      const error = new Error("Account is disabled");
      error.status = 403;
      return next(error);
    }
    if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      const error = new Error("Invalid or expired token");
      error.status = 401;
      return next(error);
    }
    req.user = user;
    return next();
  } catch (error) {
    error.status = error.status || 401;
    error.message = error.status === 401 ? "Invalid or expired token" : error.message;
    return next(error);
  }
};
