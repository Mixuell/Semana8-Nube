require("dotenv").config();
const mongoose = require("mongoose");
const { hashPassword } = require("../src/utils/password.utils");
const Store = require("../src/models/Store");
const Role = require("../src/models/Role");
const User = require("../src/models/User");
const UserRole = require("../src/models/UserRole");
const Product = require("../src/models/Product");

async function main() {
  await mongoose.connect(process.env.DATABASE_URL);

  const password = await hashPassword("TechStore2026!");

  const lima = await Store.findOneAndUpdate({ name: "Lima" }, { name: "Lima" }, { upsert: true, new: true });
  const arequipa = await Store.findOneAndUpdate({ name: "Arequipa" }, { name: "Arequipa" }, { upsert: true, new: true });

  const adminRole = await Role.findOneAndUpdate(
    { name: "Admin" },
    { name: "Admin", description: "Administrador del sistema" },
    { upsert: true, new: true }
  );
  const gerenteRole = await Role.findOneAndUpdate(
    { name: "Gerente" },
    { name: "Gerente", description: "Gerente de tienda" },
    { upsert: true, new: true }
  );
  const empleadoRole = await Role.findOneAndUpdate(
    { name: "Empleado" },
    { name: "Empleado", description: "Empleado de ventas" },
    { upsert: true, new: true }
  );
  const auditorRole = await Role.findOneAndUpdate(
    { name: "Auditor" },
    { name: "Auditor", description: "Auditor en modo lectura" },
    { upsert: true, new: true }
  );

  async function upsertUser(email, fullName, storeId) {
    return User.findOneAndUpdate(
      { email },
      { email, fullName, storeId, password, active: true, mfaEnabled: true },
      { upsert: true, new: true }
    );
  }

  const admin = await upsertUser("admin@techstore.com", "Admin TechStore", lima._id);
  const gerente = await upsertUser("gerente@techstore.com", "Gerente General", lima._id);
  const gerenteLima = await upsertUser("gerente_lima@techstore.com", "Gerente Lima", lima._id);
  const empleado = await upsertUser("empleado@techstore.com", "Empleado Ventas", lima._id);
  const auditor = await upsertUser("auditor@techstore.com", "Auditor Interno", arequipa._id);

  async function linkRole(userId, roleId) {
    await UserRole.findOneAndUpdate(
      { userId, roleId },
      { userId, roleId, assignedBy: admin._id },
      { upsert: true, new: true }
    );
  }

  await linkRole(admin._id, adminRole._id);
  await linkRole(gerente._id, gerenteRole._id);
  await linkRole(gerenteLima._id, gerenteRole._id);
  await linkRole(empleado._id, empleadoRole._id);
  await linkRole(auditor._id, auditorRole._id);

  await Product.findOneAndUpdate(
    { name: "Laptop HP", storeId: lima._id },
    {
      name: "Laptop HP",
      description: "Laptop empresarial",
      price: 4200,
      stock: 12,
      category: "Computo",
      storeId: lima._id,
      isPremium: true,
      createdBy: admin._id
    },
    { upsert: true, new: true }
  );

  await Product.findOneAndUpdate(
    { name: "Mouse Logitech", storeId: lima._id },
    {
      name: "Mouse Logitech",
      description: "Mouse inalambrico",
      price: 120,
      stock: 35,
      category: "Accesorios",
      storeId: lima._id,
      isPremium: false,
      createdBy: admin._id
    },
    { upsert: true, new: true }
  );

  console.log("Seed Mongo completado. Password demo: TechStore2026!");
}

main()
  .catch((error) => {
    console.error("Error en seed Mongo:", error.message);
    process.exit(1);
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
