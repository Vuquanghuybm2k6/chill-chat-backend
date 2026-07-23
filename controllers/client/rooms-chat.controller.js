const User = require("../../models/user.model")
const RoomChat = require("../../models/room-chat.model")

module.exports.index = async (req, res) => {
  const userId = res.locals.user.id
  const listRoomChat = await RoomChat.find({
    "users.user_id": userId,
    typeRoom: "group",
    deleted: false
  })
  res.json({ code: 200, data: { listRoomChat } })
}

module.exports.create = async (req, res) => {
  const listFriend = res.locals.user.friendList
  for (const friend of listFriend) {
    const infoFriend = await User.findOne({ _id: friend.user_id })
    friend.infoFriend = infoFriend
  }
  res.json({ code: 200, data: { listFriend } })
}

module.exports.createPost = async (req, res) => {
  const title = req.body.title
  const usersId = req.body.usersId
  const dataChat = {
    title,
    typeRoom: "group",
    users: []
  }
  usersId.forEach(userId => {
    dataChat.users.push({ user_id: userId, role: "user" })
  })
  dataChat.users.push({ user_id: res.locals.user.id, role: "superAdmin" })
  const room = new RoomChat(dataChat)
  await room.save()
  res.json({ code: 200, message: "Tạo phòng thành công", data: { roomId: room.id } })
}
