const express = require("express")
const router = express.Router()
const passport = require("../../config/passport")
const controller = require("../../controllers/client/auth.controller")

router.get("/google", passport.authenticate("google", {
  scope: ["profile", "email"],
  prompt: "consent",
  session: false
}))

router.get("/google/callback", passport.authenticate("google", {
  session: false,
  failureRedirect: "/user/login"
}), controller.googleCallback)

module.exports = router
