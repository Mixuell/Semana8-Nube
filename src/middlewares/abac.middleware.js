const Product = require("../models/Product");
const {
  canCreateProduct,
  canDeleteProduct,
  canReadProduct,
  canUpdateProduct
} = require("../utils/policy-engine");

async function abacReadProducts(req, res, next) {
  const { user } = req;
  if (user.roles.includes("Admin") || user.roles.includes("Auditor")) {
    req.productFilter = {};
  } else {
    req.productFilter = { storeId: user.storeId };
  }
  next();
}

function abacCreateProduct(req, res, next) {
  const allowed = canCreateProduct(req.user, req.body);
  if (!allowed) return res.status(403).json({ message: "No autorizado para crear este producto" });
  next();
}

async function abacUpdateProduct(req, res, next) {
  const product = await Product.findById(req.params.id).lean();

  if (!product) return res.status(404).json({ message: "Producto no encontrado" });

  const fields = Object.keys(req.body);
  const allowed = canUpdateProduct(req.user, product, fields);
  if (!allowed) return res.status(403).json({ message: "No autorizado para actualizar este producto" });

  req.product = {
    ...product,
    storeId: product.storeId.toString(),
    isPremium: product.isPremium
  };
  next();
}

async function abacDeleteProduct(req, res, next) {
  const product = await Product.findById(req.params.id).lean();

  if (!product) return res.status(404).json({ message: "Producto no encontrado" });

  const allowed = canDeleteProduct(req.user, product);
  if (!allowed) return res.status(403).json({ message: "No autorizado para eliminar este producto" });

  req.product = {
    ...product,
    storeId: product.storeId.toString(),
    isPremium: product.isPremium
  };
  next();
}

async function abacReadSingleProduct(req, res, next) {
  const product = await Product.findById(req.params.id).lean();

  if (!product) return res.status(404).json({ message: "Producto no encontrado" });
  const normalized = { ...product, storeId: product.storeId.toString(), isPremium: product.isPremium };
  if (!canReadProduct(req.user, normalized)) {
    return res.status(403).json({ message: "No autorizado para consultar este producto" });
  }

  req.product = normalized;
  next();
}

module.exports = {
  abacReadProducts,
  abacReadSingleProduct,
  abacCreateProduct,
  abacUpdateProduct,
  abacDeleteProduct
};
