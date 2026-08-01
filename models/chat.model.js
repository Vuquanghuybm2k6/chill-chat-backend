const mongoose = require("mongoose")
const chatSchema = new mongoose.Schema({
  user_id: String,
  room_chat_id: String,
  content: String,
  images: Array,
  deletedBy: [String],
  recalled: {
    type: Boolean,
    default: false
  },
  recalledAt: Date,
  edited: {
    type: Boolean,
    default: false
  },
  editedAt: Date,
  isSystem: {
    type: Boolean,
    default: false
  }
},{
  timestamps: true
});
const Chat = mongoose.model("Chat", chatSchema, "chats")
module.exports = Chat