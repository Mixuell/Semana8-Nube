const express = require("express");
const { assignRole, createUser, deleteUser, listUsers, updateUser } = require("../controllers/users.controller");
const { authMiddleware } = require("../middlewares/auth.middleware");
const { requireRoles } = require("../middlewares/rbac.middleware");

const router = express.Router();

router.use(authMiddleware);
router.use(requireRoles("Admin"));

router.get("/", listUsers);
router.post("/", createUser);
router.put("/:id", updateUser);
router.delete("/:id", deleteUser);
router.post("/assign-role", assignRole);

module.exports = router;
