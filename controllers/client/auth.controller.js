const User = require("../../models/user.model")
const RefreshToken = require("../../models/refresh-token.model")
const generateHelper = require("../../helpers/client/generate")

async function setRefreshTokenCookie(userId, req, res) {
  const token = generateHelper.generateRandomString(40)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  const refreshDoc = new RefreshToken({
    userId,
    token,
    userAgent: req.headers["user-agent"] || "",
    ip: req.ip || "",
    expiresAt
  })
  await refreshDoc.save()
  res.cookie("refreshToken", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000
  })
}

module.exports.googleCallback = async (req, res) => {
  try {
    const user = req.user
    await setRefreshTokenCookie(user.id, req, res)
    await User.updateOne({ _id: user.id }, { statusOnline: "online" })
    _io.once("connection", (socket) => {
      socket.broadcast.emit("SERVER_RETURN_USER_ONLINE", user.id)
    })
    req.flash("success", "Đăng nhập thành công")
    res.redirect("/")
  } catch (error) {
    console.log("Google callback error:", error)
    res.redirect("/user/login")
  }
}
