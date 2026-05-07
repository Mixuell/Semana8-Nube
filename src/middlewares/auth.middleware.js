const User = require("../models/User");
const UserRole = require("../models/UserRole");
const { verifyToken } = require("../utils/jwt.utils");

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) return res.status(401).json({ message: "Token no proporcionado" });

  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.userId);

    if (!user || !user.active) {
      return res.status(401).json({ message: "Usuario no valido" });
    }

    const assignments = await UserRole.find({ userId: user._id }).populate("roleId");

    req.user = {
      id: user._id.toString(),
      email: user.email,
      storeId: user.storeId.toString(),
      roles: assignments.map((a) => a.roleId?.name).filter(Boolean)
    };
    next();
  } catch (error) {
    return res.status(401).json({ message: "Token invalido o expirado" });
  }
}

module.exports = { authMiddleware };
