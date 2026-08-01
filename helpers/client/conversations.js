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
  const allRoomIds = friendRooms.map(r => r.id).concat(groupRooms.map(r => r.id)) // concat là nối tất cả các room từ friend đến group với nhau
  const statsMap = {}
  const lastMsgMap = {}
  if (allRoomIds.length > 0) {
    const stats = await Chat.aggregate([ // aggregate pipeline
      { $match: { room_chat_id: { $in: allRoomIds }, deletedBy: { $nin: [userId] } } }, // lấy ra tin nhắn của tất cả các phòng loại trừ tin nhắn đã bị xóa bởi bản thân
      { $group: { _id: "$room_chat_id", count: { $sum: 1 }, lastMessageAt: { $max: "$createdAt" } } }
      //count: { $sum: 1 } nghĩa là mỗi document +1
      // { $max: "$createdAt" } nghĩa là lấy giá trị lớn nhất theo createdAt, tức là sẽ lấy tin nhắn mới nhất
    ])
    stats.forEach(s => { statsMap[s._id] = s })

    // Lấy tin nhắn cuối cùng (chưa bị xóa) của từng phòng để hiển thị preview
    const lastMessages = await Chat.aggregate([
      { $match: { room_chat_id: { $in: allRoomIds }, deletedBy: { $nin: [userId] } } },
      { $sort: { createdAt: -1, _id: -1 } }, // ưu tiên sắp xếp theo thời gian giảm dần( tin nhắn mới nhất), 
      // nếu hai tin nhắn cùng thời điểm thì sắp xếp theo id giảm dần
      { $group: { _id: "$room_chat_id", lastMessage: { $first: "$$ROOT" } } }
      // $first: lấy document đầu tiên của nhóm nhưng do đã sắp xếp nên document đầu tiên là tin nhắn mới nhất
      // $$ROOT: lấy toàn bộ thông tin của document
    ])
    const senderIds = [...new Set(lastMessages.map(m => m.lastMessage.user_id))] // ...new để biến set thành array
    const senderMap = {}
    if (senderIds.length > 0) {
      const senders = await User.find({ _id: { $in: senderIds } }).select("_id fullName")
      senders.forEach(s => { senderMap[s.id] = s.fullName })
    }
    lastMessages.forEach(item => {
      const m = item.lastMessage
      let preview = ""
      if (m.recalled) preview = "Đã thu hồi tin nhắn"
      else if (m.content && m.content.trim()) preview = m.content
      else if (m.images && m.images.length > 0) preview = "[Hình ảnh]"
      lastMsgMap[item._id] = {
        preview: preview,
        userId: m.user_id,
        senderName: senderMap[m.user_id] || "",
        lastMessageAt: m.createdAt,
        isSystem: m.isSystem
      }
    })
  }

  // Nội dung preview hiển thị trong sidebar: nhóm chat thì thêm tên người gửi
  const buildLastMessage = (room, last) => {
    if (!last || !last.preview) return ""
    if (last.isSystem) return last.preview
    if (room.typeRoom === "group" && last.userId != userId && last.senderName) {
      return `${last.senderName}: ${last.preview}`
    }
    return last.preview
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
    const last = lastMsgMap[room.id]
    conversations.push({
      roomChatId: room.id,
      userId: otherUser.id, 
      fullName: otherUser.fullName,
      avatar: otherUser.avatar,
      statusOnline: otherUser.statusOnline,
      isFriend: isFriend,
      type: "friend",
      lastMessage: buildLastMessage(room, last),
      lastMessageAt: (last && last.lastMessageAt) || (stat && stat.lastMessageAt) || room.updatedAt || room.createdAt
      // toán tử or lấy giá trị đầu tiên tồn tại tính từ trái qua phải
    })
  }

  for (const room of groupRooms) {
    const stat = statsMap[room.id]
    const last = lastMsgMap[room.id]
    conversations.push({
      roomChatId: room.id,
      userId: "",
      fullName: room.title,
      avatar: room.avatar || "",
      statusOnline: "",
      isFriend: false,
      type: "group",
      lastMessage: buildLastMessage(room, last),
      lastMessageAt: (last && last.lastMessageAt) || (stat && stat.lastMessageAt) || room.updatedAt || room.createdAt
    })
  }

  // Sắp xếp theo thời gian tin nhắn mới nhất (gần nhất lên đầu)
  conversations.sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))

  return { conversations, rooms: groupRooms }
}
