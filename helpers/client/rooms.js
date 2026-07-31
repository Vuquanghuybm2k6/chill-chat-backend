const RoomChat = require("../../models/room-chat.model")
const Chat = require("../../models/chat.model")

// Lấy phòng friend tốt nhất (nhiều tin nhắn nhất, nếu bằng thì mới nhất) giữa 2 người
module.exports.getBestFriendRoom = async (userIdA, userIdB) => {
  const rooms = await RoomChat.find({
    typeRoom: "friend",
    deleted: false,
    "users.user_id": { $all: [userIdA, userIdB] }
  })
  if (rooms.length <= 1) return rooms[0] || null

  const counts = await Chat.aggregate([
    { $match: { room_chat_id: { $in: rooms.map(r => r.id) } } },
    { $group: { _id: "$room_chat_id", count: { $sum: 1 } } }
  ])
  const countMap = {}
  counts.forEach(c => { countMap[c._id] = c.count })
  rooms.sort((a, b) => {
    const ca = countMap[a.id] || 0
    const cb = countMap[b.id] || 0
    if (ca !== cb) return cb - ca
    return b.updatedAt - a.updatedAt
  })
  return rooms[0]
}

module.exports.findOrCreateFriendRoom = async (userIdA, userIdB) => {
  const room = await module.exports.getBestFriendRoom(userIdA, userIdB)
  if (room) return room
  const newRoom = new RoomChat({
    typeRoom: "friend",
    users: [
      {
        user_id: userIdA,
        role: "superAdmin"
      },
      {
        user_id: userIdB,
        role: "superAdmin"
      }
    ]
  })
  await newRoom.save()
  return newRoom
}
