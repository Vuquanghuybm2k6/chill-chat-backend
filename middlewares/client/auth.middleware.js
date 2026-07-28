const RefreshToken = require("../../models/refresh-token.model")

module.exports.auth = async (req, res, next) => {
  const refreshTokenCookie = req.cookies.refreshToken
  if (!refreshTokenCookie) {
    return res.redirect("/user/login")
  }
  try {
    const refreshDoc = await RefreshToken.findOne({
      token: refreshTokenCookie,
      revoked: false,
      expiresAt: { $gt: new Date() }
    })
    if (!refreshDoc) {
      return res.redirect("/user/login")
    }
    next()
  } catch (error) {
    return res.redirect("/user/login")
  }
}
