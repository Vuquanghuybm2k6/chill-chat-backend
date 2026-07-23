const Chat = require("../../models/chat.model")

module.exports = (io) => {
  io.on('connection', (socket) => {
    const userId = socket.user.id
    const fullName = socket.user.fullName

    socket.on("CLIENT_JOIN_ROOM", (roomChatId) => {
      socket.join(roomChatId)
    })

    socket.on("CLIENT_SEND_MESSAGE", async (payload) => {
      const roomChatId = payload.roomChatId
      const messageType = payload.type || "text"
      const content = payload.content || ""
      const images = messageType === "image" && payload.imageUrl ? [payload.imageUrl] : []

      const chat = new Chat({
        user_id: userId,
        content,
        type: messageType,
        images,
        room_chat_id: roomChatId
      })
      await chat.save()

      io.to(roomChatId).emit("SERVER_RETURN_MESSAGE", {
        userId,
        fullName,
        content,
        imageUrl: payload.imageUrl || null,
        type: messageType,
        room_chat_id: roomChatId
      })
    })
  })
}
