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

// [POST]: /rooms-chat/add-members/:roomChatId
module.exports.addMembers = async (req, res) => {
  const roomChatId = req.params.roomChatId
  const myUser = res.locals.user
  const room = await RoomChat.findOne({
    _id: roomChatId,
    typeRoom: "group",
    deleted: false
  })
  if (!room) return res.redirect("/rooms-chat")

  // Chỉ thành viên trong nhóm mới được thêm người khác
  const isMember = room.users.some(u => u.user_id == myUser.id)
  if (!isMember) return res.redirect(`/chat/${roomChatId}`)

  let usersId = req.body.usersId || []
  if (!Array.isArray(usersId)) usersId = [usersId]

  const existingIdSet = new Set(room.users.map(u => u.user_id))
  const toAddIds = usersId.filter(id => id && !existingIdSet.has(id))

  if (toAddIds.length > 0) {
    const addedUsers = await User.find({
      _id: { $in: toAddIds },
      deleted: false,
      status: "active"
    }).select("id fullName avatar")

    const addedIdSet = new Set(addedUsers.map(u => u.id))
    addedUsers.forEach(u => {
      room.users.push({ user_id: u.id, role: "user" })
    })
    await room.save()

    const addedNames = addedUsers.map(u => u.fullName).join(", ")
    const systemChat = new Chat({
      user_id: myUser.id,
      room_chat_id: roomChatId,
      content: `${myUser.fullName} đã thêm ${addedNames} vào nhóm`,
      isSystem: true
    })
    await systemChat.save()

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

    // Thông báo toast + âm thanh cho các thành viên cũ (trừ bản thân và thành viên mới)
    for (const u of room.users) {
      if (u.user_id !== myUser.id && !addedIdSet.has(u.user_id) && _userSockets[u.user_id]) {
        for (const sid of _userSockets[u.user_id]) {
          _io.to(sid).emit("SERVER_GROUP_ADD_MEMBER_NOTIFICATION", {
            roomChatId,
            roomTitle: room.title,
            isGroup: true,
            fromName: myUser.fullName,
            content: systemChat.content,
            avatar: myUser.avatar || ""
          })
        }
      }
    }

    // Thông báo cho thành viên mới được thêm vào
    for (const u of addedUsers) {
      if (_userSockets[u.id]) {
        for (const sid of _userSockets[u.id]) {
          _io.to(sid).emit("SERVER_MESSAGE_NOTIFICATION", {
            roomChatId,
            roomTitle: room.title,
            isGroup: true,
            fromUserId: myUser.id,
            fromName: myUser.fullName,
            content: `${myUser.fullName} đã thêm bạn vào nhóm "${room.title}"`,
            avatar: myUser.avatar || ""
          })
        }
      }
    }
  }

  res.redirect(`/chat/${roomChatId}`)
}

// [POST]: /rooms-chat/remove-member/:roomChatId
module.exports.removeMember = async (req, res) => {
  const roomChatId = req.params.roomChatId
  const targetUserId = req.body.userId
  const myUser = res.locals.user
  const room = await RoomChat.findOne({
    _id: roomChatId,
    typeRoom: "group",
    deleted: false
  })
  if (!room) return res.redirect("/rooms-chat")

  // Chỉ quản trị viên mới được xóa thành viên
  const myInfo = room.users.find(u => u.user_id == myUser.id)
  if (!myInfo || myInfo.role !== "superAdmin") {
    req.flash("error", "Chỉ quản trị viên mới có quyền xóa thành viên")
    return res.redirect(`/chat/${roomChatId}`)
  }

  const target = room.users.find(u => u.user_id == targetUserId)
  if (!target) return res.redirect(`/chat/${roomChatId}`)

  // Không thể xóa quản trị viên khác hoặc chính mình
  if (target.role === "superAdmin" || target.user_id == myUser.id) {
    req.flash("error", "Không thể xóa quản trị viên hoặc chính mình")
    return res.redirect(`/chat/${roomChatId}`)
  }

  const removedUser = await User.findOne({ _id: targetUserId }).select("id fullName avatar")

  room.users = room.users.filter(u => u.user_id != targetUserId)
  await room.save()

  // Tin nhắn hệ thống thông báo ai đã bị xóa khỏi nhóm
  const removedName = removedUser ? removedUser.fullName : "thành viên"
  const systemChat = new Chat({
    user_id: myUser.id,
    room_chat_id: roomChatId,
    content: `${myUser.fullName} đã xóa ${removedName} khỏi nhóm`,
    isSystem: true
  })
  await systemChat.save()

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

  // Thông báo toast + âm thanh cho các thành viên còn lại (trừ bản thân)
  for (const u of room.users) {
    if (u.user_id !== myUser.id && _userSockets[u.user_id]) {
      for (const sid of _userSockets[u.user_id]) {
        _io.to(sid).emit("SERVER_GROUP_REMOVE_MEMBER_NOTIFICATION", {
          roomChatId,
          roomTitle: room.title,
          isGroup: true,
          fromName: myUser.fullName,
          content: systemChat.content,
          avatar: myUser.avatar || ""
        })
      }
    }
  }

  // Thông báo cho thành viên bị xóa khỏi nhóm
  if (_userSockets[targetUserId]) {
    for (const sid of _userSockets[targetUserId]) {
      _io.to(sid).emit("SERVER_GROUP_REMOVED", {
        roomChatId,
        roomTitle: room.title,
        removedBy: myUser.fullName
      })
    }
  }

  res.redirect(`/chat/${roomChatId}`)
}

// [POST]: /rooms-chat/promote-admin/:roomChatId
module.exports.promoteAdmin = async (req, res) => {
  const roomChatId = req.params.roomChatId
  const targetUserId = req.body.userId
  const myUser = res.locals.user
  const room = await RoomChat.findOne({
    _id: roomChatId,
    typeRoom: "group",
    deleted: false
  })
  if (!room) return res.redirect("/rooms-chat")

  // Chỉ quản trị viên mới được bổ nhiệm quản trị viên
  const myInfo = room.users.find(u => u.user_id == myUser.id)
  if (!myInfo || myInfo.role !== "superAdmin") {
    req.flash("error", "Chỉ quản trị viên mới có quyền bổ nhiệm quản trị viên")
    return res.redirect(`/chat/${roomChatId}`)
  }

  const target = room.users.find(u => u.user_id == targetUserId)
  if (!target) return res.redirect(`/chat/${roomChatId}`)

  // Không thể bổ nhiệm người đã là quản trị viên
  if (target.role === "superAdmin") {
    req.flash("error", "Người này đã là quản trị viên")
    return res.redirect(`/chat/${roomChatId}`)
  }

  target.role = "superAdmin"
  await room.save()

  const targetUser = await User.findOne({ _id: targetUserId }).select("fullName")

  // Tin nhắn hệ thống thông báo ai được bổ nhiệm làm quản trị viên
  const promotedName = targetUser ? targetUser.fullName : "thành viên"
  const systemChat = new Chat({
    user_id: myUser.id,
    room_chat_id: roomChatId,
    content: `${myUser.fullName} đã bổ nhiệm ${promotedName} làm quản trị viên`,
    isSystem: true
  })
  await systemChat.save()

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

  // Thông báo toast + âm thanh cho các thành viên khác (trừ bản thân)
  for (const u of room.users) {
    if (u.user_id !== myUser.id && _userSockets[u.user_id]) {
      for (const sid of _userSockets[u.user_id]) {
        _io.to(sid).emit("SERVER_GROUP_PROMOTE_ADMIN_NOTIFICATION", {
          roomChatId,
          roomTitle: room.title,
          isGroup: true,
          fromName: myUser.fullName,
          content: systemChat.content,
          avatar: myUser.avatar || ""
        })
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