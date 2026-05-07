function hasRole(user, roleName) {
  return user.roles.includes(roleName);
}

function sameStore(a, b) {
  return String(a) === String(b);
}

function canReadProduct(user, product) {
  if (hasRole(user, "Admin") || hasRole(user, "Auditor")) return true;
  return sameStore(product.storeId, user.storeId);
}

function canCreateProduct(user, payload) {
  if (hasRole(user, "Admin")) return true;
  if (hasRole(user, "Auditor")) return false;
  if (hasRole(user, "Gerente")) return payload.storeId === user.storeId;
  if (hasRole(user, "Empleado")) {
    return payload.storeId === user.storeId && payload.isPremium === false;
  }
  return false;
}

function canUpdateProduct(user, product, fieldsToUpdate) {
  if (hasRole(user, "Auditor")) return false;
  if (hasRole(user, "Admin")) return true;

  if (hasRole(user, "Gerente")) {
    if (!sameStore(product.storeId, user.storeId)) return false;
    return !fieldsToUpdate.includes("category");
  }

  if (hasRole(user, "Empleado")) {
    if (!sameStore(product.storeId, user.storeId)) return false;
    return fieldsToUpdate.length === 1 && fieldsToUpdate[0] === "stock";
  }

  return false;
}

function canDeleteProduct(user, product) {
  if (hasRole(user, "Admin")) return true;
  if (hasRole(user, "Gerente")) {
    return sameStore(product.storeId, user.storeId) && product.isPremium === false;
  }
  return false;
}

module.exports = {
  hasRole,
  canReadProduct,
  canCreateProduct,
  canUpdateProduct,
  canDeleteProduct
};
