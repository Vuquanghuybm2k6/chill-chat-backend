require("dotenv").config()
const mongoose = require("mongoose")
const Chat = require("../models/chat.model")
const User = require("../models/user.model")
const RoomChat = require("../models/room-chat.model")

async function cleanup() {
  await mongoose.connect(process.env.MONGO_URL)
  console.log("Connect success")

  const rooms = await RoomChat.find({ typeRoom: "friend", deleted: false })

  const groups = new Map()
  for (const room of rooms) {
    const userIds = room.users.map(u => u.user_id).sort()
    const key = userIds.join("__")
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(room)
  }

  let removedCount = 0
  for (const [key, roomList] of groups) {
    if (roomList.length <= 1) continue

    const counts = await Chat.aggregate([
      { $match: { room_chat_id: { $in: roomList.map(r => r.id) } } },
      { $group: { _id: "$room_chat_id", count: { $sum: 1 } } }
    ])
    const countMap = {}
    counts.forEach(c => { countMap[c._id] = c.count })

    roomList.sort((a, b) => {
      const ca = countMap[a.id] || 0
      const cb = countMap[b.id] || 0
      if (ca !== cb) return cb - ca
      return b.updatedAt - a.updatedAt
    })

    const keepRoom = roomList[0]
    const removeRooms = roomList.slice(1)

    for (const room of removeRooms) {
      // Chuyển tin nhắn của phòng trùng sang phòng giữ lại
      await Chat.updateMany(
        { room_chat_id: room.id },
        { $set: { room_chat_id: keepRoom.id } }
      )
      await RoomChat.deleteOne({ _id: room.id })
      removedCount++
    }

    // Cập nhật lại friendList trỏ về phòng được giữ
    await User.updateMany(
      { "friendList.room_chat_id": { $in: removeRooms.map(r => r.id) } },
      { $set: { "friendList.$[elem].room_chat_id": keepRoom.id } },
      { arrayFilters: [{ "elem.room_chat_id": { $in: removeRooms.map(r => r.id) } }] }
    )

    console.log(`Nhóm ${key}: giữ phòng ${keepRoom.id}, xóa ${removeRooms.length} phòng trùng`)
  }

  console.log(`Đã xóa ${removedCount} phòng trùng`)
  await mongoose.disconnect()
}

cleanup().catch(err => {
  console.error(err)
  process.exit(1)
})
