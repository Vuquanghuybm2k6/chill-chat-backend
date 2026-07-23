const Chat = require("../../models/chat.model")
const User = require("../../models/user.model")

module.exports.index = async (req, res) => {
  const roomChatId = req.params.roomChatId
  const chats = await Chat.find({ deleted: false, room_chat_id: roomChatId })
  for (const chat of chats) {
    const infoUser = await User.findOne({ _id: chat.user_id, deleted: false }).select("fullName avatar")
    chat.infoUser = infoUser
  }
  res.json({ code: 200, data: { chats } })
}

module.exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No image uploaded" })
    }
    const imageUrl = req.body[req.file.fieldname] || `/uploads/${req.file.filename}`
    return res.json({ success: true, imageUrl })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}
