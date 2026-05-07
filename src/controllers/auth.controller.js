const User = require("../models/User");
const Store = require("../models/Store");
const UserRole = require("../models/UserRole");
const { comparePassword, hashPassword, validatePasswordStrength } = require("../utils/password.utils");
const { generateMfaCode, sendMfaCodeByEmail } = require("../utils/mfa.utils");
const { signAccessToken, signMfaTicket, verifyToken } = require("../utils/jwt.utils");

async function register(req, res) {
  const { email, password, fullName, storeId } = req.body;

  if (!email || !password || !fullName || !storeId) {
    return res.status(400).json({ message: "Faltan campos requeridos" });
  }

  if (!validatePasswordStrength(password)) {
    return res.status(400).json({
      message: "Password inseguro: minimo 8 caracteres, mayuscula, numero y caracter especial"
    });
  }

  const exists = await User.findOne({ email }).lean();
  if (exists) return res.status(409).json({ message: "El email ya esta registrado" });

  const store = await Store.findById(storeId).lean();
  if (!store) return res.status(404).json({ message: "Tienda no encontrada" });

  const hashed = await hashPassword(password);
  const created = await User.create({
    email,
    password: hashed,
    fullName,
    storeId,
    mfaEnabled: true,
    active: true
  });

  return res.status(201).json({
    message: "Usuario registrado",
    user: { id: created._id, email: created.email, fullName: created.fullName, storeId: created.storeId }
  });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email });

  if (!user || !user.active) return res.status(401).json({ message: "Credenciales invalidas" });

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return res.status(423).json({ message: "Cuenta bloqueada temporalmente por intentos fallidos" });
  }

  const isValid = await comparePassword(password, user.password);
  if (!isValid) {
    const nextAttempts = user.failedLoginAttempts + 1;
    if (nextAttempts >= 5) {
      user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      user.failedLoginAttempts = 0;
    } else {
      user.failedLoginAttempts = nextAttempts;
    }
    await user.save();
    return res.status(401).json({ message: "Credenciales invalidas" });
  }

  const mfaCode = generateMfaCode();
  const minutes = Number(process.env.MFA_CODE_EXPIRES_MINUTES || 5);
  const expiresAt = new Date(Date.now() + minutes * 60 * 1000);
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.mfaCode = mfaCode;
  user.mfaCodeExpiresAt = expiresAt;
  user.mfaAttempts = 0;
  await user.save();
  await sendMfaCodeByEmail(user.email, mfaCode);

  const mfaTicket = signMfaTicket({ userId: user._id.toString() });
  return res.json({
    message: "Credenciales correctas. Ingrese codigo MFA",
    mfaRequired: true,
    mfaTicket
  });
}

async function verifyMfa(req, res) {
  const { mfaTicket, code } = req.body;

  if (!mfaTicket || !code) {
    return res.status(400).json({ message: "mfaTicket y code son requeridos" });
  }

  let payload;
  try {
    payload = verifyToken(mfaTicket);
  } catch (error) {
    return res.status(401).json({ message: "Ticket MFA invalido o expirado" });
  }

  if (payload.purpose !== "mfa") return res.status(401).json({ message: "Ticket MFA invalido" });
  const user = await User.findById(payload.userId);
  if (!user) return res.status(404).json({ message: "Usuario no encontrado" });

  const assignments = await UserRole.find({ userId: user._id }).populate("roleId");
  const roles = assignments.map((a) => a.roleId?.name).filter(Boolean);

  if (!user.mfaCode || !user.mfaCodeExpiresAt || user.mfaCodeExpiresAt < new Date()) {
    return res.status(401).json({ message: "Codigo MFA expirado. Inicie sesion nuevamente" });
  }

  if (user.mfaAttempts >= 3) {
    return res.status(423).json({ message: "Maximo de intentos MFA excedido. Inicie sesion nuevamente" });
  }

  if (user.mfaCode !== String(code)) {
    user.mfaAttempts += 1;
    await user.save();
    return res.status(401).json({ message: "Codigo MFA incorrecto" });
  }

  user.mfaCode = null;
  user.mfaCodeExpiresAt = null;
  user.mfaAttempts = 0;
  await user.save();

  const accessToken = signAccessToken({
    userId: user._id.toString(),
    email: user.email
  });

  return res.json({
    message: "Acceso concedido",
    token: accessToken,
    user: {
      id: user._id,
      email: user.email,
      fullName: user.fullName,
      storeId: user.storeId,
      roles
    }
  });
}

module.exports = { register, login, verifyMfa };
