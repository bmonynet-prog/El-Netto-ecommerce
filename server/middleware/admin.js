module.exports = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    const error = new Error("Admin access required");
    error.status = 403;
    return next(error);
  }
  return next();
};
