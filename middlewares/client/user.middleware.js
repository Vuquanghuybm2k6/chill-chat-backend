const User = require("../../models/user.model")
const RefreshToken = require("../../models/refresh-token.model")
const jwtHelper = require("../../helpers/client/jwt")

module.exports.infoUser = async (req, res, next) => {
  const refreshTokenCookie = req.cookies.refreshToken
  if (refreshTokenCookie) {
    try {
      const refreshDoc = await RefreshToken.findOne({
        token: refreshTokenCookie,
        revoked: false,
        expiresAt: { $gt: new Date() }
      })
      if (refreshDoc) {
        const user = await User.findOne({
          _id: refreshDoc.userId,
          deleted: false
        })
        if (user) {
          res.locals.user = user
          res.locals.accessToken = jwtHelper.generateAccessToken(user.id)
        }
      }
    } catch (error) {
      console.log("User middleware error:", error)
    }
  }
  next()
}
