const User = require("../../models/user.model")
const RoomChat = require("../../models/room-chat.model")
const Chat = require("../../models/chat.model")
// [GET]: /rooms-chat
module.exports.index = async (req, res) => {
  const userId = res.locals.user.id
  const listRoomChat = await RoomChat.find({
    "users.user_id": userId,
    typeRoom: "group",
    deleted: false
  })
  res.render("client/pages/rooms-chat/index", {
    pageTitle: "Danh sách phòng",
    listRoomChat: listRoomChat
  })
}

// [GET]: /rooms-chat/create
module.exports.create = async (req, res) => {
  const listFriend = []
  for (const friend of res.locals.user.friendList) {
    const infoFriend = await User.findOne({
      _id: friend.user_id,
      deleted: false,
      status: "active"
    }).select("fullName")
    if (infoFriend) {
      listFriend.push({
        user_id: friend.user_id,
        infoFriend: infoFriend
      })
    }
  }
  res.render("client/pages/rooms-chat/create", {
    pageTitle: "Tạo phòng",
    listFriend: listFriend
  })
}

// [POST]: /rooms-chat/create
module.exports.createPost = async (req, res) => {
  const title = req.body.title
  const usersId = req.body.usersId || []
  const totalMembers = usersId.length + 1
  if (totalMembers < 3) {
    req.flash("error", "Để tạo nhóm cần ít nhất ba thành viên")
    return res.redirect("/rooms-chat/create")
  }
  const dataChat = {
    title: title,
    typeRoom: "group",
    users: [],
  }
  usersId.forEach(userId =>{
    dataChat.users.push({
      user_id: userId,
      role: "user"
    })
  })
  dataChat.users.push({
    user_id: res.locals.user.id,
    role: "superAdmin"
  })
  const room = new RoomChat(dataChat)
  await room.save()

  // Tin nhắn hệ thống thông báo ai đã tạo nhóm
  const creator = res.locals.user
  const systemChat = new Chat({
    user_id: creator.id,
    room_chat_id: room.id,
    content: `${creator.fullName} đã tạo nhóm "${title}"`,
    isSystem: true
  })
  await systemChat.save()

  // Thông báo realtime cho các thành viên trong nhóm
  const messageData = {
    messageId: systemChat.id,
    userId: creator.id,
    fullName: creator.fullName,
    content: systemChat.content,
    images: [],
    room_chat_id: room.id,
    isSystem: true
  }
  _io.to(room.id).emit("SERVER_RETURN_MESSAGE", messageData)
  for (const u of room.users) {
    if (u.user_id !== creator.id && _userSockets[u.user_id]) {
      for (const sid of _userSockets[u.user_id]) {
        _io.to(sid).emit("SERVER_MESSAGE_NOTIFICATION", {
          roomChatId: room.id,
          roomTitle: title,
          fromUserId: creator.id,
          fromName: creator.fullName,
          content: systemChat.content,
          avatar: creator.avatar || ""
        })
      }
    }
  }

  res.redirect(`/chat/${room.id}`)
}

// [POST]: /rooms-chat/avatar/:roomChatId
module.exports.updateAvatar = async (req, res) => {
  const roomChatId = req.params.roomChatId
  const userId = res.locals.user.id
  const room = await RoomChat.findOne({
    _id: roomChatId,
    typeRoom: "group",
    deleted: false
  })
  if (!room) return res.redirect("/rooms-chat")

  // Chỉ thành viên trong nhóm mới được đổi ảnh
  const isMember = room.users.some(u => u.user_id == userId)
  if (!isMember) return res.redirect(`/chat/${roomChatId}`)

  if (req.body.avatar) {
    room.avatar = req.body.avatar
    await room.save()

    const myUser = res.locals.user

    // Tin nhắn hệ thống thông báo ai đã đổi ảnh nhóm
    const systemChat = new Chat({
      user_id: myUser.id,
      room_chat_id: roomChatId,
      content: `${myUser.fullName} đã thay đổi ảnh nhóm`,
      isSystem: true
    })
    await systemChat.save()

    _io.to(roomChatId).emit("SERVER_RETURN_ROOM_AVATAR", {
      roomChatId,
      avatar: room.avatar
    })
    _io.to(roomChatId).emit("SERVER_RETURN_MESSAGE", {
      messageId: systemChat.id,
      userId: myUser.id,
      fullName: myUser.fullName,
      content: systemChat.content,
      images: [],
      room_chat_id: roomChatId,
      isSystem: true
    })

    // Thông báo toast + âm thanh cho các thành viên khác (trừ bản thân)
    for (const u of room.users) {
      if (u.user_id !== myUser.id && _userSockets[u.user_id]) {
        for (const sid of _userSockets[u.user_id]) {
          _io.to(sid).emit("SERVER_GROUP_AVATAR_NOTIFICATION", {
            roomChatId,
            roomTitle: room.title,
            isGroup: true,
            fromUserId: myUser.id,
            fromName: myUser.fullName,
            content: systemChat.content,
            avatar: myUser.avatar || ""
          })
        }
      }
    }
  }

  res.redirect(`/chat/${roomChatId}`)
}

// [POST]: /rooms-chat/leave/:roomChatId
module.exports.leave = async (req, res) => {
  const roomChatId = req.params.roomChatId
  const myUser = res.locals.user
  const room = await RoomChat.findOne({
    _id: roomChatId,
    typeRoom: "group",
    deleted: false
  })
  if (!room) return res.redirect("/")

  const index = room.users.findIndex(u => u.user_id == myUser.id) // tìm vị trí chỉ số của người dùng trong mảng room.users
  if (index === -1) return res.redirect("/")

  room.users.splice(index, 1)// xóa vị trí người đó đi

  // Nếu người tạo rời nhóm và vẫn còn thành viên thì chuyển quyền quản trị
  if (room.users.length > 0 && !room.users.some(u => u.role === "superAdmin")) {
    room.users[0].role = "superAdmin"
  }

  // Tin nhắn hệ thống thông báo ai đã rời nhóm
  const systemChat = new Chat({
    user_id: myUser.id,
    room_chat_id: roomChatId,
    content: `${myUser.fullName} đã rời nhóm`,
    isSystem: true
  })
  await systemChat.save()

  if (room.users.length === 0) {
    room.deleted = true
    room.deletedAt = new Date()
  }
  await room.save()

  // Real-time cho các thành viên còn lại
  const messageData = {
    messageId: systemChat.id,
    userId: myUser.id,
    fullName: myUser.fullName,
    content: systemChat.content,
    images: [],
    room_chat_id: roomChatId,
    isSystem: true
  }
  _io.to(roomChatId).emit("SERVER_RETURN_MESSAGE", messageData)
  for (const u of room.users) {
    if (_userSockets[u.user_id]) {
      for (const sid of _userSockets[u.user_id]) {
        _io.to(sid).emit("SERVER_MESSAGE_NOTIFICATION", {
          roomChatId,
          roomTitle: room.title,
          fromUserId: myUser.id,
          fromName: myUser.fullName,
          content: systemChat.content,
          avatar: myUser.avatar || ""
        })
      }
    }
  }

  res.redirect("/")
}