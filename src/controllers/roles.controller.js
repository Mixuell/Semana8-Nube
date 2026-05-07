const Role = require("../models/Role");
const UserRole = require("../models/UserRole");

async function createRole(req, res) {
  const { name, description } = req.body;
  const role = await Role.create({ name, description });
  res.status(201).json(role);
}

async function getRoles(req, res) {
  const roles = await Role.find().sort({ createdAt: 1 });
  res.json(roles);
}

async function updateRole(req, res) {
  const role = await Role.findByIdAndUpdate(
    req.params.id,
    { name: req.body.name, description: req.body.description },
    { new: true }
  );
  if (!role) return res.status(404).json({ message: "Rol no encontrado" });
  res.json(role);
}

async function deleteRole(req, res) {
  const inUse = await UserRole.countDocuments({ roleId: req.params.id });
  if (inUse > 0) {
    return res.status(400).json({ message: "No se puede eliminar rol con usuarios asignados" });
  }
  const deleted = await Role.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ message: "Rol no encontrado" });
  res.json({ message: "Rol eliminado" });
}

module.exports = { createRole, getRoles, updateRole, deleteRole };
