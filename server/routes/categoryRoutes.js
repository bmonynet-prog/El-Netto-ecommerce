const express = require("express");
const { listCategories, getCategory } = require("../controllers/categoryController");

const router = express.Router();

router.get("/", listCategories);
router.get("/:id", getCategory);

module.exports = router;
