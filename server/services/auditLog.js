const ActivityLog = require("../models/ActivityLog");

const recordActivity = async (
  req,
  { action, entity, entityId = "", details = {}, actorId = null },
) => {
  try {
    return await ActivityLog.create({
      actor: actorId || req.user?._id || null,
      action,
      entity,
      entityId: String(entityId),
      details,
      ipAddress: req.ip || "",
    });
  } catch (error) {
    console.error("Activity logging failed:", error.message);
    return null;
  }
};

module.exports = recordActivity;
