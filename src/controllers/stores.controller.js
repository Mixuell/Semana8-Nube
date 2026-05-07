const Store = require("../models/Store");

async function listStores(req, res) {
  const isGlobal = req.user.roles.includes("Admin") || req.user.roles.includes("Auditor");
  if (isGlobal) {
    const stores = await Store.find().sort({ name: 1 });
    return res.json(stores);
  }
  const store = await Store.findById(req.user.storeId);
  return res.json(store ? [store] : []);
}

module.exports = { listStores };
