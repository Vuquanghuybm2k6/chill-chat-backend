const User = require("../../models/user.model")
const RoomChat = require("../../models/room-chat.model")

module.exports = (io) => {
  io.on('connection', (socket) => {
    const idA = socket.user.id

    socket.on("CLIENT_ADD_FRIEND", async (idB) => {
      const existUserAInB = await User.findOne({ _id: idB, acceptFriends: idA })
      if (!existUserAInB) {
        await User.updateOne({ _id: idB }, { $push: { acceptFriends: idA } })
      }

      const existUserBInA = await User.findOne({ _id: idA, requestFriends: idB })
      if (!existUserBInA) {
        await User.updateOne({ _id: idA }, { $push: { requestFriends: idB } })
      }

      const infoUserB = await User.findOne({ _id: idB })
      const lengthAcceptFriend = infoUserB.acceptFriends.length
      socket.broadcast.emit("SERVER_RETURN_LENGTH_ACCEPT_FRIEND", { idB, lengthAcceptFriend })

      const infoUserA = await User.findOne({ _id: idA }).select("id fullName avatar")
      socket.broadcast.emit("SERVER_RETURN_INFO_ACCEPT_FRIEND", { idB, infoUserA })
    })

    socket.on("CLIENT_CANCEL_FRIEND", async (idB) => {
      const existUserAInB = await User.findOne({ _id: idB, acceptFriends: idA })
      if (existUserAInB) {
        await User.updateOne({ _id: idB }, { $pull: { acceptFriends: idA } })
      }

      const existUserBInA = await User.findOne({ _id: idA, requestFriends: idB })
      if (existUserBInA) {
        await User.updateOne({ _id: idA }, { $pull: { requestFriends: idB } })
      }

      const infoUserB = await User.findOne({ _id: idB })
      const lengthAcceptFriend = infoUserB.acceptFriends.length
      socket.broadcast.emit("SERVER_RETURN_LENGTH_ACCEPT_FRIEND", { idB, lengthAcceptFriend })

      socket.broadcast.emit("SERVER_RETURN_USER_ID_CANCEL_FRIEND", { idA, idB })
    })

    socket.on("CLIENT_REFUSE_FRIEND", async (idB) => {
      const existUserAInB = await User.findOne({ _id: idB, requestFriends: idA })
      if (existUserAInB) {
        await User.updateOne({ _id: idB }, { $pull: { requestFriends: idA } })
      }

      const existUserBInA = await User.findOne({ _id: idA, acceptFriends: idB })
      if (existUserBInA) {
        await User.updateOne({ _id: idA }, { $pull: { acceptFriends: idB } })
      }
    })

    socket.on("CLIENT_ACCEPT_FRIEND", async (idB) => {
      const existUserAInB = await User.findOne({ _id: idB, requestFriends: idA })
      const existUserBInA = await User.findOne({ _id: idA, acceptFriends: idB })

      let roomChat
      if (existUserAInB && existUserBInA) {
        roomChat = new RoomChat({
          typeRoom: "friend",
          users: [
            { user_id: idA, role: "superAdmin" },
            { user_id: idB, role: "superAdmin" }
          ]
        })
        await roomChat.save()
      }

      if (existUserAInB) {
        await User.updateOne({
          _id: idB
        }, {
          $push: { friendList: { user_id: idA, room_chat_id: roomChat.id } },
          $pull: { requestFriends: idA }
        })
      }

      if (existUserBInA) {
        await User.updateOne({
          _id: idA
        }, {
          $push: { friendList: { user_id: idB, room_chat_id: roomChat.id } },
          $pull: { acceptFriends: idB }
        })
      }
    })

    socket.on("CLIENT_UNFRIEND", async (idB) => {
      const existUserAInB = await User.findOne({ _id: idB, "friendList.user_id": idA, deleted: false })
      const existUserBInA = await User.findOne({ _id: idA, "friendList.user_id": idB, deleted: false })

      if (existUserAInB) {
        await User.updateOne({ _id: idB }, { $pull: { friendList: { user_id: idA } } })
      }
      if (existUserBInA) {
        await User.updateOne({ _id: idA }, { $pull: { friendList: { user_id: idB } } })
      }

      socket.emit("SERVER_RETURN_UNFRIEND", { idA, idB })
      socket.broadcast.emit("SERVER_RETURN_UNFRIEND", { idA, idB })
    })
  })
}
