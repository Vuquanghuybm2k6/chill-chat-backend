const express = require("express")
const router = express.Router()
const multer = require('multer')
const upload = multer()
const controller = require("../../controllers/client/chat.controller")
const chatMiddleware = require("../../middlewares/client/chat.middleware")
router.get('/:roomChatId', chatMiddleware.isAccess, controller.index)
router.post('/upload-images', upload.array("images", 10), controller.uploadImages)
module.exports = router