function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    const hasAnyRole = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasAnyRole) {
      return res.status(403).json({
        message: `Acceso denegado. Requiere rol: ${allowedRoles.join(" o ")}`
      });
    }
    next();
  };
}

module.exports = { requireRoles };
