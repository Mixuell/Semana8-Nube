const express = require("express");
const { listStores } = require("../controllers/stores.controller");
const { authMiddleware } = require("../middlewares/auth.middleware");

const router = express.Router();
router.use(authMiddleware);
router.get("/", listStores);

module.exports = router;
