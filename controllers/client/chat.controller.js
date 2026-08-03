const chatSocket = require("../../sockets/client/chat.socket")
const Chat = require("../../models/chat.model")
const User = require("../../models/user.model")
const RoomChat = require("../../models/room-chat.model")
const { getConversations } = require("../../helpers/client/conversations")
const { findOrCreateFriendRoom } = require("../../helpers/client/rooms")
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

// [GET]: /chat/open/:userId
module.exports.openChatWith = async (req, res) => {
  const userId = res.locals.user.id
  const otherUserId = req.params.userId
  if (userId == otherUserId) {
    return res.redirect("/")
  }
  const otherUser = await User.findOne({
    _id: otherUserId,
    deleted: false,
    status: "active"
  })
  if (!otherUser) {
    return res.redirect("/")
  }
  const room = await findOrCreateFriendRoom(userId, otherUserId)
  res.redirect(`/chat/${room.id}`)
}

// [POST]: /chat/:roomChatId
module.exports.index = async (req, res) => {
  const roomChatId = req.params.roomChatId
  const userId = res.locals.user.id
  // Socket io
  chatSocket(req,res)
  // End Socket io

  // Lấy danh sách cuộc trò chuyện để hiển thị sidebar
  const { conversations } = await getConversations(userId)

  // Lấy messages của room hiện tại
  let chats = await Chat.find({ room_chat_id: roomChatId })
  chats = chats.filter(chat => !chat.deletedBy.includes(userId)) // lấy ra những đoạn tin nhắn mà người dùng chưa xóa
  for(const chat of chats){
    const infoUser = await User.findOne({_id: chat.user_id, deleted: false}).select("fullName avatar")
    chat.infoUser = infoUser
  }

  // Lấy thông tin room hiện tại
  const currentRoom = await RoomChat.findOne({_id: roomChatId})
  let roomTitle = ""
  let roomAvatar = ""
  let otherUserId = ""
  let otherUserStatus = ""
  if (currentRoom.typeRoom === "friend") {
    const other = currentRoom.users.find(u => u.user_id != userId)
    if (other) {
      otherUserId = other.user_id
      const otherUser = await User.findOne({ _id: other.user_id }).select("fullName avatar statusOnline")
      roomTitle = otherUser.fullName
      roomAvatar = otherUser.avatar
      otherUserStatus = otherUser.statusOnline
    }
  } else {
    roomTitle = currentRoom.title
    roomAvatar = currentRoom.avatar || "https://cdn-icons-png.flaticon.com/512/2353/2353549.png"
  }

  // Lấy danh sách thành viên nhóm để hiển thị trong modal thông tin
  let groupMembers = []
  let friendCandidates = []
  let currentUserRole = ""
  if (currentRoom.typeRoom === "group") {
    currentUserRole = currentRoom.users.find(u => u.user_id == userId)?.role || ""
    const memberIds = currentRoom.users.map(u => u.user_id)
    const memberUsers = await User.find({ _id: { $in: memberIds } }).select("id fullName avatar statusOnline")
    const memberMap = {}
    memberUsers.forEach(u => { memberMap[u.id] = u })
    groupMembers = currentRoom.users.map(u => ({
      user_id: u.user_id,
      role: u.role,
      fullName: memberMap[u.user_id] ? memberMap[u.user_id].fullName : "Thành viên đã rời",
      avatar: memberMap[u.user_id] ? memberMap[u.user_id].avatar : "",
      statusOnline: memberMap[u.user_id] ? memberMap[u.user_id].statusOnline : "offline"
    }))

    // Bạn bè chưa có trong nhóm để làm ứng viên thêm thành viên
    const memberIdSet = new Set(memberIds)
    const friendList = res.locals.user.friendList || []
    const candidateIds = friendList.map(f => f.user_id).filter(id => !memberIdSet.has(id))
    if (candidateIds.length > 0) {
      const candidateUsers = await User.find({
        _id: { $in: candidateIds },
        deleted: false,
        status: "active"
      }).select("id fullName avatar")
      friendCandidates = candidateUsers.map(u => ({
        user_id: u.id,
        fullName: u.fullName,
        avatar: u.avatar
      }))
    }
  }

  res.render("client/pages/chat/index", {
    pageTitle: roomTitle,
    chats: chats,
    conversations: conversations,
    roomChatId: roomChatId,
    roomTitle: roomTitle,
    roomAvatar: roomAvatar,
    roomType: currentRoom.typeRoom,
    otherUserId: otherUserId,
    otherUserStatus: otherUserStatus,
    groupMembers: groupMembers,
    friendCandidates: friendCandidates,
    currentUserRole: currentUserRole
  })
}
