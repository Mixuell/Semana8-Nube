const Product = require("../models/Product");
const { logAction } = require("../utils/logger");

async function listProducts(req, res) {
  const where = req.productFilter?.storeId ? { storeId: req.productFilter.storeId } : {};
  const products = await Product.find(where).populate("storeId", "name").sort({ createdAt: 1 });
  res.json(products);
}

async function getProductById(req, res) {
  res.json(req.product);
}

async function createProduct(req, res) {
  const payload = req.body;
  const created = await Product.create({
    name: payload.name,
    description: payload.description || "",
    price: Number(payload.price),
    stock: Number(payload.stock),
    category: payload.category,
    storeId: payload.storeId,
    isPremium: Boolean(payload.isPremium),
    createdBy: req.user.id
  });

  await logAction({
    userId: req.user.id,
    action: "CREATE",
    entity: "Product",
    entityId: created._id
  });

  res.status(201).json(created);
}

async function updateProduct(req, res) {
  const id = req.params.id;
  const allowedFields = ["name", "description", "price", "stock", "category", "storeId", "isPremium"];
  const data = {};
  for (const key of allowedFields) {
    if (req.body[key] !== undefined) {
      data[key] = key === "price" ? Number(req.body[key]) : key === "stock" ? Number(req.body[key]) : req.body[key];
    }
  }
  if (Object.keys(data).length === 0) return res.status(400).json({ message: "No hay campos para actualizar" });
  const updated = await Product.findByIdAndUpdate(id, data, { new: true });
  if (!updated) return res.status(404).json({ message: "Producto no encontrado" });

  await logAction({
    userId: req.user.id,
    action: "UPDATE",
    entity: "Product",
    entityId: updated._id,
    details: { fields: Object.keys(req.body) }
  });

  res.json(updated);
}

async function deleteProduct(req, res) {
  const deleted = await Product.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ message: "Producto no encontrado" });
  await logAction({
    userId: req.user.id,
    action: "DELETE",
    entity: "Product",
    entityId: deleted._id
  });
  res.json({ message: "Producto eliminado" });
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
};
