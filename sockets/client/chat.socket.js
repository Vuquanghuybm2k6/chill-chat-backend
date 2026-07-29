const Chat = require("../../models/chat.model")
module.exports = async (req,res) =>{
  const userId = res.locals.user.id
  const fullName = res.locals.user.fullName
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
      _io.to(roomChatId).emit("SERVER_RETURN_MESSAGE",{
        messageId: chat.id,
        userId: userId,
        fullName: fullName,
        content: content,
        images: images,
        room_chat_id: roomChatId
      })
    })
  })
}