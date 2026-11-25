const jwt = require("jsonwebtoken");
const User = require("../models/User");

module.exports = async (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  if (!token) {
    const error = new Error("No token provided");
    error.status = 401;
    return next(error);
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id);
    if (!user) {
      const error = new Error("User not found");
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
