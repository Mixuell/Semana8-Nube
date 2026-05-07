const express = require("express");
const {
  createProduct,
  deleteProduct,
  getProductById,
  listProducts,
  updateProduct
} = require("../controllers/products.controller");
const { authMiddleware } = require("../middlewares/auth.middleware");
const {
  abacCreateProduct,
  abacDeleteProduct,
  abacReadProducts,
  abacReadSingleProduct,
  abacUpdateProduct
} = require("../middlewares/abac.middleware");

const router = express.Router();
router.use(authMiddleware);

router.get("/", abacReadProducts, listProducts);
router.get("/:id", abacReadSingleProduct, getProductById);
router.post("/", abacCreateProduct, createProduct);
router.put("/:id", abacUpdateProduct, updateProduct);
router.delete("/:id", abacDeleteProduct, deleteProduct);

module.exports = router;
