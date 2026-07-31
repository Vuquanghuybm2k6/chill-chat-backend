const Chat = require("../../models/chat.model")
const RoomChat = require("../../models/room-chat.model")
module.exports = async (req,res) =>{
  const userId = res.locals.user.id
  const fullName = res.locals.user.fullName
  const userAvatar = res.locals.user.avatar || ""
  const roomChatId = req.params.roomChatId
  _io.once('connection', (socket)=>{
    socket.join(roomChatId)
    socket.on("CLIENT_TYPING", ()=>{
      socket.broadcast.to(roomChatId).emit("SERVER_RETURN_TYPING", {
        userId: userId,
        fullName: fullName
      })
    })

    socket.on("CLIENT_STOP_TYPING", ()=>{
      socket.broadcast.to(roomChatId).emit("SERVER_RETURN_STOP_TYPING", {
        userId: userId
      })
    })

    socket.on("CLIENT_RECALL_MESSAGE", async (messageId)=>{
      const chat = await Chat.findOne({ _id: messageId, room_chat_id: roomChatId })
      if(!chat || chat.recalled) return
      if(chat.user_id !== userId){
        socket.emit("SERVER_RETURN_ERROR", { message: "Không thể thu hồi tin nhắn của người khác" })
        return
      }
      const now = Date.now()
      const msgTime = new Date(chat.createdAt).getTime()
      if(now - msgTime > 24 * 60 * 60 * 1000){
        socket.emit("SERVER_RETURN_ERROR", { message: "Quá 24h không thể thu hồi" })
        return
      }
      chat.recalled = true
      chat.recalledAt = new Date()
      await chat.save()
      _io.to(roomChatId).emit("SERVER_RETURN_RECALL_MESSAGE", {
        messageId: chat.id,
        userId: userId,
        fullName: fullName
      })
    })

    socket.on("CLIENT_EDIT_MESSAGE", async ({ messageId, content })=>{
      if(!content.trim()) return
      const chat = await Chat.findOne({ _id: messageId, room_chat_id: roomChatId })
      if(!chat || chat.user_id !== userId || chat.recalled) return
      const now = Date.now()
      const msgTime = new Date(chat.createdAt).getTime()
      if(now - msgTime > 24 * 60 * 60 * 1000){
        socket.emit("SERVER_RETURN_ERROR", { message: "Quá 24h không thể chỉnh sửa" })
        return
      }
      chat.content = content
      chat.edited = true
      chat.editedAt = new Date()
      await chat.save()
      _io.to(roomChatId).emit("SERVER_RETURN_EDIT_MESSAGE", {
        messageId: chat.id,
        content: content
      })
    })

    socket.on("CLIENT_DELETE_MESSAGE", async (messageId)=>{
      const chat = await Chat.findOne({ _id: messageId, room_chat_id: roomChatId })
      if(chat && !chat.deletedBy.includes(userId)){
        chat.deletedBy.push(userId)
        await chat.save()
      }
      socket.emit("SERVER_RETURN_DELETE_MESSAGE", { messageId })
    })

    socket.on("CLIENT_SEND_MESSAGE", async (data)=>{
      const content = data.content || ""
      const images = data.images || []
      const chat = new Chat({
        user_id: userId,
        content: content,
        images: images,
        room_chat_id: roomChatId
      })
      await chat.save()
      const messageData = {
        messageId: chat.id,
        userId: userId,
        fullName: fullName,
        content: content,
        images: images,
        room_chat_id: roomChatId
      }
      _io.to(roomChatId).emit("SERVER_RETURN_MESSAGE", messageData)

      const room = await RoomChat.findOne({ _id: roomChatId })
      const roomTitle = room ? room.title : ""
      for (const u of (room?.users || [])) {
        if (u.user_id !== userId && _userSockets[u.user_id]) {
          for (const sid of _userSockets[u.user_id]) {
            _io.to(sid).emit("SERVER_MESSAGE_NOTIFICATION", {
              roomChatId,
              roomTitle,
              fromUserId: userId,
              fromName: fullName,
              content: content || (images.length > 0 ? "[Hình ảnh]" : ""),
              avatar: userAvatar
            })
          }
        }
      }
    })
  })
}