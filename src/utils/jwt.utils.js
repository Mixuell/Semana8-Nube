const jwt = require("jsonwebtoken");

function signAccessToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "8h"
  });
}

function signMfaTicket(payload) {
  return jwt.sign({ ...payload, purpose: "mfa" }, process.env.JWT_SECRET, {
    expiresIn: "10m"
  });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = {
  signAccessToken,
  signMfaTicket,
  verifyToken
};
