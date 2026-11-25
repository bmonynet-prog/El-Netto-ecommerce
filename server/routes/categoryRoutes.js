const express = require("express");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const {
  listCategories,
  createCategory,
} = require("../controllers/categoryController");

const router = express.Router();

router.get("/", listCategories);
router.post("/", auth, admin, createCategory);

module.exports = router;
