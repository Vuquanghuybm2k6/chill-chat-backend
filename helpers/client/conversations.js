const User = require("../../models/user.model")
const RoomChat = require("../../models/room-chat.model")
const Chat = require("../../models/chat.model")

module.exports.getConversations = async (userId) => {
  const myUser = await User.findOne({ _id: userId })
  if (!myUser) return { conversations: [], rooms: [] }

  const friendList = myUser.friendList || []
  let friendRooms = await RoomChat.find({
    "users.user_id": userId,
    typeRoom: "friend",
    deleted: false
  })

  const groupRooms = await RoomChat.find({
    "users.user_id": userId,
    typeRoom: "group",
    deleted: false
  })

  // Thống kê số tin nhắn + thời gian tin nhắn mới nhất cho tất cả phòng
  const allRoomIds = friendRooms.map(r => r.id).concat(groupRooms.map(r => r.id))
  const statsMap = {}
  if (allRoomIds.length > 0) {
    const stats = await Chat.aggregate([
      { $match: { room_chat_id: { $in: allRoomIds } } },
      { $group: { _id: "$room_chat_id", count: { $sum: 1 }, lastMessageAt: { $max: "$createdAt" } } }
    ])
    stats.forEach(s => { statsMap[s._id] = s })
  }

  // Nếu có nhiều phòng friend giữa cùng 2 người (do dữ liệu cũ tạo trùng),
  // chỉ giữ lại phòng có nhiều tin nhắn nhất cho mỗi người
  if (friendRooms.length > 1) {
    friendRooms.sort((a, b) => {
      const ca = (statsMap[a.id] && statsMap[a.id].count) || 0
      const cb = (statsMap[b.id] && statsMap[b.id].count) || 0
      if (ca !== cb) return cb - ca
      return b.updatedAt - a.updatedAt
    })
  }

  const seenUsers = new Set()
  const conversations = []
  for (const room of friendRooms) {
    const other = room.users.find(u => u.user_id != userId)
    if (!other || seenUsers.has(other.user_id)) continue
    seenUsers.add(other.user_id)
    const otherUser = await User.findOne({
      _id: other.user_id,
      deleted: false,
      status: "active"
    }).select("id fullName avatar statusOnline")
    if (!otherUser) continue
    const isFriend = friendList.some(item => item.user_id == other.user_id)
    const stat = statsMap[room.id]
    conversations.push({
      roomChatId: room.id,
      userId: otherUser.id, 
      fullName: otherUser.fullName,
      avatar: otherUser.avatar,
      statusOnline: otherUser.statusOnline,
      isFriend: isFriend,
      type: "friend",
      lastMessageAt: (stat && stat.lastMessageAt) || room.updatedAt || room.createdAt
    })
  }

  for (const room of groupRooms) {
    const stat = statsMap[room.id]
    conversations.push({
      roomChatId: room.id,
      userId: "",
      fullName: room.title,
      avatar: "",
      statusOnline: "",
      isFriend: false,
      type: "group",
      lastMessageAt: (stat && stat.lastMessageAt) || room.updatedAt || room.createdAt
    })
  }

  // Sắp xếp theo thời gian tin nhắn mới nhất (gần nhất lên đầu)
  conversations.sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))

  return { conversations, rooms: groupRooms }
}
