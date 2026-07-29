const chatSocket = require("../../sockets/client/chat.socket")
const Chat = require("../../models/chat.model")
const User = require("../../models/user.model")
const RoomChat = require("../../models/room-chat.model")
const cloudinary = require("cloudinary").v2
const streamifier = require("streamifier")

// [POST]: /chat/upload-images
module.exports.uploadImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" })
    }
    const urls = []
    for (const file of req.files) {
      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "chill-chat/images" },
          (error, result) => {
            if (result) resolve(result)
            else reject(error)
          }
        )
        streamifier.createReadStream(file.buffer).pipe(stream)
      })
      urls.push(result.secure_url)
    }
    res.json({ images: urls })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
}

// [GET]: /chat/:roomChatId
module.exports.index = async (req, res) => {
  const roomChatId = req.params.roomChatId
  const userId = res.locals.user.id
  // Socket io
  chatSocket(req,res)
  // End Socket io

  // Lấy danh sách bạn bè để hiển thị sidebar
  const myUser = await User.findOne({_id: userId})
  const friendListId = myUser.friendList.map(item => item.user_id)
  const friendUsers = await User.find({
    _id: { $in: friendListId },
    deleted: false,
    status: "active"
  }).select("id fullName avatar statusOnline")
  const friendList = myUser.friendList
  friendUsers.forEach(user => {
    const infoUser = friendList.find(item => item.user_id == user.id)
    user.roomChatId = infoUser.room_chat_id
  })

  // Lấy danh sách phòng group
  const listRoomChat = await RoomChat.find({
    "users.user_id": userId,
    typeRoom: "group",
    deleted: false
  })

  // Lấy messages của room hiện tại
  let chats = await Chat.find({ room_chat_id: roomChatId })
  chats = chats.filter(chat => !chat.deletedBy.includes(userId)) // lấy ra những đoạn tin nhắn mà người dùng chưa xóa
  for(const chat of chats){
    const infoUser = await User.findOne({_id: chat.user_id, deleted: false}).select("fullName avatar")
    chat.infoUser = infoUser
  }

  // Lấy thông tin room hiện tại
  const currentRoom = await RoomChat.findOne({_id: roomChatId})
  let roomTitle = "Chat"
  let roomAvatar = ""
  if(currentRoom.typeRoom === "friend"){
    const otherUserId = currentRoom.users.find(u => u.user_id != userId)
    if(otherUserId){
      const otherUser = await User.findOne({_id: otherUserId.user_id}).select("fullName avatar statusOnline")
      roomTitle = otherUser.fullName
      roomAvatar = otherUser.avatar
    }
  } else {
    roomTitle = currentRoom.title
  }

  res.render("client/pages/chat/index", {
    pageTitle: roomTitle,
    chats: chats,
    friendUsers: friendUsers,
    listRoomChat: listRoomChat,
    roomChatId: roomChatId,
    roomTitle: roomTitle,
    roomAvatar: roomAvatar
  })
}
