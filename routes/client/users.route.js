const express = require("express")
const router = express.Router()
const controller = require("../../controllers/client/users.controller")
router.get('/not-friend', controller.notFriend)
router.get('/request', controller.request)
router.get('/accept', controller.accept)
router.get('/friends', controller.friends)
router.get('/search', controller.search)
module.exports = router