const ActionLog = require("../models/ActionLog");

async function logAction({ userId, action, entity, entityId, details }) {
  try {
    await ActionLog.create({
      userId,
      action,
      entity,
      entityId: entityId ? String(entityId) : null,
      details: details ? JSON.stringify(details) : null
    });
  } catch (error) {
    console.error("No se pudo registrar ActionLog:", error.message);
  }
}

module.exports = { logAction };
