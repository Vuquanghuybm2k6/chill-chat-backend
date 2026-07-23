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
        _id: chat._id,
        userId,
        fullName,
        content,
        imageUrl: payload.imageUrl || null,
        type: messageType,
        room_chat_id: roomChatId,
        createdAt: chat.createdAt
      })
    })

    socket.on("CLIENT_TYPING", (roomChatId) => {
      socket.to(roomChatId).emit("SERVER_RETURN_TYPING", {
        userId,
        fullName,
        roomChatId
      })
    })

    socket.on("CLIENT_STOP_TYPING", (roomChatId) => {
      socket.to(roomChatId).emit("SERVER_RETURN_STOP_TYPING", {
        userId,
        roomChatId
      })
    })
  })
}
