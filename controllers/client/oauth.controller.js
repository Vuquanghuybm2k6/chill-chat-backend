const passport = require("../../config/passport")
const User = require("../../models/user.model")
const RefreshToken = require("../../models/refresh-token.model")
const jwt = require("jsonwebtoken")
const mongoose = require("mongoose")
const generateHelper = require("../../helpers/client/generate")
const { logActivity } = require("../../helpers/client/activity-log")

const generateAccessToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "1h" })
}

const generateRefreshToken = async (userId, userAgent = "", ip = "") => {
  const token = generateHelper.generateRandomString(40)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  await RefreshToken.create({
    userId: new mongoose.Types.ObjectId(userId),
    token,
    userAgent,
    ip,
    expiresAt
  })
  return token
}

const frontendUrl = process.env.CORS_ORIGIN || "http://localhost:5173"

if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
  module.exports.google = (req, res) => res.redirect(`${frontendUrl}/login?error=oauth_not_configured`)
  module.exports.googleCallback = (req, res) => res.redirect(`${frontendUrl}/login?error=oauth_not_configured`)
} else {
  module.exports.google = passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false
  })

  module.exports.googleCallback = (req, res, next) => {
    passport.authenticate("google", { session: false }, async (err, user) => {
      if (err || !user) {
        return res.redirect(`${frontendUrl}/login?error=oauth_failed`)
      }
      try {
        const accessToken = generateAccessToken(user.id)
        const refreshToken = await generateRefreshToken(
          user.id,
          req.headers["user-agent"],
          req.ip
        )
        logActivity({
          userId: user.id,
          action: "LOGIN",
          details: { email: user.email, provider: "google" },
          ip: req.ip,
          userAgent: req.headers["user-agent"]
        })
        const userData = {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          avatar: user.avatar
        }
        res.redirect(
          `${frontendUrl}/oauth/callback?accessToken=${accessToken}&refreshToken=${refreshToken}&user=${encodeURIComponent(JSON.stringify(userData))}`
        )
      } catch (error) {
        res.redirect(`${frontendUrl}/login?error=server_error`)
      }
    })(req, res, next)
  }
}
