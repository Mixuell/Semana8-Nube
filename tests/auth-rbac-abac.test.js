const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../src/app");
const { hashPassword } = require("../src/utils/password.utils");
const Store = require("../src/models/Store");
const Role = require("../src/models/Role");
const User = require("../src/models/User");
const UserRole = require("../src/models/UserRole");
const Product = require("../src/models/Product");

let mongoServer;
let seeded = {};

async function loginWithMfa(email, password) {
  const loginRes = await request(app).post("/api/auth/login").send({ email, password });
  expect(loginRes.status).toBe(200);
  expect(loginRes.body.mfaRequired).toBe(true);
  const user = await User.findOne({ email });
  const verifyRes = await request(app).post("/api/auth/verify-mfa").send({
    mfaTicket: loginRes.body.mfaTicket,
    code: user.mfaCode
  });
  expect(verifyRes.status).toBe(200);
  return verifyRes.body.token;
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  const password = await hashPassword("TechStore2026!");
  const lima = await Store.create({ name: "Lima" });
  const arequipa = await Store.create({ name: "Arequipa" });
  const adminRole = await Role.create({ name: "Admin", description: "Administrador" });
  const gerenteRole = await Role.create({ name: "Gerente", description: "Gerente" });
  const empleadoRole = await Role.create({ name: "Empleado", description: "Empleado" });
  const auditorRole = await Role.create({ name: "Auditor", description: "Auditor" });

  const admin = await User.create({ email: "admin@techstore.com", password, fullName: "Admin", storeId: lima._id });
  const gerenteLima = await User.create({
    email: "gerente_lima@techstore.com",
    password,
    fullName: "Gerente Lima",
    storeId: lima._id
  });
  const empleado = await User.create({
    email: "empleado@techstore.com",
    password,
    fullName: "Empleado",
    storeId: lima._id
  });
  const auditor = await User.create({
    email: "auditor@techstore.com",
    password,
    fullName: "Auditor",
    storeId: arequipa._id
  });

  await UserRole.create({ userId: admin._id, roleId: adminRole._id, assignedBy: admin._id });
  await UserRole.create({ userId: gerenteLima._id, roleId: gerenteRole._id, assignedBy: admin._id });
  await UserRole.create({ userId: empleado._id, roleId: empleadoRole._id, assignedBy: admin._id });
  await UserRole.create({ userId: auditor._id, roleId: auditorRole._id, assignedBy: admin._id });

  const laptop = await Product.create({
    name: "Laptop HP",
    description: "Laptop empresarial",
    price: 4200,
    stock: 12,
    category: "Computo",
    storeId: lima._id,
    isPremium: true,
    createdBy: admin._id
  });
  const mouse = await Product.create({
    name: "Mouse Logitech",
    description: "Mouse inalambrico",
    price: 120,
    stock: 35,
    category: "Accesorios",
    storeId: lima._id,
    isPremium: false,
    createdBy: admin._id
  });

  seeded = { laptop, mouse };
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

test("Escenario 1: login con MFA exitoso para gerente", async () => {
  const loginRes = await request(app).post("/api/auth/login").send({
    email: "gerente_lima@techstore.com",
    password: "TechStore2026!"
  });
  expect(loginRes.status).toBe(200);
  expect(loginRes.body.mfaRequired).toBe(true);
  expect(loginRes.body.mfaTicket).toBeTruthy();

  const user = await User.findOne({ email: "gerente_lima@techstore.com" });
  const verifyRes = await request(app).post("/api/auth/verify-mfa").send({
    mfaTicket: loginRes.body.mfaTicket,
    code: user.mfaCode
  });
  expect(verifyRes.status).toBe(200);
  expect(verifyRes.body.token).toBeTruthy();
});

test("Escenario 2: RBAC bloquea a empleado al crear rol", async () => {
  const empleadoToken = await loginWithMfa("empleado@techstore.com", "TechStore2026!");
  const res = await request(app)
    .post("/api/roles")
    .set("Authorization", `Bearer ${empleadoToken}`)
    .send({ name: "Supervisor", description: "No deberia crear" });

  expect(res.status).toBe(403);
});

test("Escenario 3: Gerente de Lima puede actualizar precio de producto de Lima", async () => {
  const gerenteToken = await loginWithMfa("gerente_lima@techstore.com", "TechStore2026!");

  const res = await request(app)
    .put(`/api/products/${seeded.laptop._id}`)
    .set("Authorization", `Bearer ${gerenteToken}`)
    .send({ price: 4300 });

  expect(res.status).toBe(200);
  expect(res.body.price).toBe(4300);
});

test("Escenario 4: Empleado no puede eliminar producto", async () => {
  const empleadoToken = await loginWithMfa("empleado@techstore.com", "TechStore2026!");
  const res = await request(app)
    .delete(`/api/products/${seeded.mouse._id}`)
    .set("Authorization", `Bearer ${empleadoToken}`);

  expect(res.status).toBe(403);
});
