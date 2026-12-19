const express = require("express");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const {
  listPublicProducts,
  getPublicProduct,
  validateProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");

const router = express.Router();

router.get("/", listPublicProducts);
router.get("/:id", getPublicProduct);
router.post("/", auth, admin, validateProduct, createProduct);
router.put("/:id", auth, admin, validateProduct, updateProduct);
router.patch("/:id", auth, admin, validateProduct, updateProduct);
router.delete("/:id", auth, admin, deleteProduct);

module.exports = router;
