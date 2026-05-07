const express = require("express");
const { inventorySummary } = require("../controllers/reports.controller");
const { authMiddleware } = require("../middlewares/auth.middleware");

const router = express.Router();
router.use(authMiddleware);
router.get("/inventory-summary", inventorySummary);

module.exports = router;
