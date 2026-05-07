const Product = require("../models/Product");

async function inventorySummary(req, res) {
  const filter = {};
  if (!req.user.roles.includes("Admin") && !req.user.roles.includes("Auditor")) {
    filter.storeId = req.user.storeId;
  }

  const products = await Product.find(filter).populate("storeId").lean();
  const byStore = {};

  let totalPieces = 0;
  let inventoryValue = 0;

  for (const p of products) {
    const storeName = p.storeId?.name || "Sin tienda";
    if (!byStore[storeName]) {
      byStore[storeName] = {
        tienda: storeName,
        productos: 0,
        stockTotal: 0,
        valorInventario: 0
      };
    }
    const pieces = p.stock || 0;
    const value = Number(p.price || 0) * pieces;
    byStore[storeName].productos += 1;
    byStore[storeName].stockTotal += pieces;
    byStore[storeName].valorInventario += value;

    totalPieces += pieces;
    inventoryValue += value;
  }

  res.json({
    generatedAt: new Date().toISOString(),
    resumen: {
      totalProductos: products.length,
      totalUnidades: totalPieces,
      valorInventario: Math.round(inventoryValue * 100) / 100
    },
    porTienda: Object.values(byStore),
    items: products.map((x) => ({
      id: x._id,
      nombre: x.name,
      categoria: x.category,
      precio: x.price,
      stock: x.stock,
      premium: Boolean(x.isPremium),
      tienda: x.storeId?.name || null
    }))
  });
}

module.exports = { inventorySummary };
