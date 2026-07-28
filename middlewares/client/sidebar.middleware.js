const User = require("../../models/user.model")
const RoomChat = require("../../models/room-chat.model")

module.exports.sidebar = async (req, res, next) => {
  if (res.locals.user) {
    try {
      const userId = res.locals.user.id
      const myUser = await User.findOne({ _id: userId })

      const friendListId = myUser.friendList.map(item => item.user_id)
      const friendUsers = await User.find({
        _id: { $in: friendListId },
        deleted: false,
        status: "active"
      }).select("id fullName avatar statusOnline")

      const friendList = myUser.friendList
      friendUsers.forEach(user => {
        const infoUser = friendList.find(item => item.user_id == user.id)
        user.roomChatId = infoUser.room_chat_id
      })

      const listRoomChat = await RoomChat.find({
        "users.user_id": userId,
        typeRoom: "group",
        deleted: false
      })

      res.locals.sidebarFriends = friendUsers
      res.locals.sidebarRooms = listRoomChat
    } catch (error) {
      console.log("Sidebar data error:", error)
    }
  }
  next()
}
