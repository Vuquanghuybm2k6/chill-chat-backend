const homeRoutes = require("./home.route")
const userRoutes = require("./user.route")
const chatRoutes = require("./chat.route")
const usersRoutes = require("./users.route")
const roomsChatRoutes = require("./rooms-chat.route")
const oauthRoutes = require("./oauth.route")
const userMiddleware = require("../../middlewares/client/user.middleware")
const authMiddleware = require("../../middlewares/client/auth.middleware")

module.exports = (app) => {
  app.use("/api", userMiddleware.infoUser, homeRoutes)
  app.use("/api/user", userRoutes)
  app.use("/auth", oauthRoutes)
  app.use("/api/chat", authMiddleware.auth, chatRoutes)
  app.use("/api/users", authMiddleware.auth, usersRoutes)
  app.use("/api/rooms-chat", authMiddleware.auth, roomsChatRoutes)
}
