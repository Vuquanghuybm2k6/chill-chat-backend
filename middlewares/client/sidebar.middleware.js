const { getConversations } = require("../../helpers/client/conversations")

module.exports.sidebar = async (req, res, next) => {
  if (res.locals.user) {
    try {
      const userId = res.locals.user.id
      const { conversations, rooms } = await getConversations(userId)

      res.locals.sidebarConversations = conversations
      res.locals.sidebarRooms = rooms
    } catch (error) {
      console.log("Sidebar data error:", error)
    }
  }
  next()
}
