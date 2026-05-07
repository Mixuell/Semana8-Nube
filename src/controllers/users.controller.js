const User = require("../models/User");
const UserRole = require("../models/UserRole");
const { hashPassword, validatePasswordStrength } = require("../utils/password.utils");

async function listUsers(req, res) {
  const users = await User.find().populate("storeId");
  const assignments = await UserRole.find().populate("roleId");
  const roleMap = new Map();
  for (const a of assignments) {
    const key = a.userId.toString();
    if (!roleMap.has(key)) roleMap.set(key, []);
    if (a.roleId?.name) roleMap.get(key).push(a.roleId.name);
  }
  res.json(
    users.map((u) => ({
      id: u._id,
      email: u.email,
      fullName: u.fullName,
      active: u.active,
      store: u.storeId?.name || null,
      roles: roleMap.get(u._id.toString()) || []
    }))
  );
}

async function createUser(req, res) {
  const { email, password, fullName, storeId, active } = req.body;
  if (!validatePasswordStrength(password)) {
    return res.status(400).json({ message: "Password inseguro" });
  }
  const hashed = await hashPassword(password);
  const user = await User.create({
    email,
    password: hashed,
    fullName,
    storeId,
    active: active !== false
  });
  res.status(201).json({ id: user._id, email: user.email, fullName: user.fullName, storeId: user.storeId });
}

async function updateUser(req, res) {
  const data = {};

  if (req.body.fullName !== undefined) {
    data.fullName = req.body.fullName;
  }
  if (req.body.storeId !== undefined) {
    data.storeId = req.body.storeId;
  }
  if (req.body.active !== undefined) {
    data.active = req.body.active;
  }
  if (req.body.password) {
    if (!validatePasswordStrength(req.body.password)) {
      return res.status(400).json({ message: "Password inseguro" });
    }
    data.password = await hashPassword(req.body.password);
  }
  if (Object.keys(data).length === 0) return res.status(400).json({ message: "No hay campos para actualizar" });
  const user = await User.findByIdAndUpdate(req.params.id, data, { new: true });
  if (!user) return res.status(404).json({ message: "Usuario no encontrado" });
  res.json({ id: user._id, email: user.email, fullName: user.fullName, storeId: user.storeId, active: user.active });
}

async function deleteUser(req, res) {
  const deleted = await User.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ message: "Usuario no encontrado" });
  await UserRole.deleteMany({ userId: req.params.id });
  res.json({ message: "Usuario eliminado" });
}

async function assignRole(req, res) {
  const { userId, roleId } = req.body;
  const exists = await UserRole.findOne({ userId, roleId });
  if (exists) return res.status(200).json({ message: "El usuario ya tiene ese rol asignado" });
  const assignment = await UserRole.create({
    userId,
    roleId,
    assignedBy: req.user.id
  });
  res.status(201).json(assignment);
}

module.exports = { listUsers, createUser, updateUser, deleteUser, assignRole };
