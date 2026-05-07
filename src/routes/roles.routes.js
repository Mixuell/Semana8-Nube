const express = require("express");
const { createRole, deleteRole, getRoles, updateRole } = require("../controllers/roles.controller");
const { authMiddleware } = require("../middlewares/auth.middleware");
const { requireRoles } = require("../middlewares/rbac.middleware");

const router = express.Router();

router.use(authMiddleware);
router.get("/", getRoles);
router.post("/", requireRoles("Admin"), createRole);
router.put("/:id", requireRoles("Admin"), updateRole);
router.delete("/:id", requireRoles("Admin"), deleteRole);

module.exports = router;
