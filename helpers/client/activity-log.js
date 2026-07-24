const ActivityLog = require("../../models/activity-log.model")

const logActivity = async ({ userId, action, details = {}, ip = "", userAgent = "" }) => {
  try {
    await ActivityLog.create({ userId, action, details, ip, userAgent })
  } catch (error) {
    console.error("Log activity error:", error)
  }
}

module.exports = { logActivity }
