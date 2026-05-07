const bcrypt = require("bcryptjs");

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

function validatePasswordStrength(password) {
  return PASSWORD_REGEX.test(password);
}

async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

async function comparePassword(raw, hashed) {
  return bcrypt.compare(raw, hashed);
}

module.exports = {
  validatePasswordStrength,
  hashPassword,
  comparePassword
};
