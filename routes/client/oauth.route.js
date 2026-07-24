const express = require("express")
const router = express.Router()
const controller = require("../../controllers/client/oauth.controller")

router.get("/google", controller.google)
router.get("/google/callback", controller.googleCallback)

module.exports = router
