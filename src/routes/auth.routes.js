const express = require("express");
const { login, register, verifyMfa } = require("../controllers/auth.controller");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/verify-mfa", verifyMfa);

module.exports = router;
