const User = require("../../models/user.model")
const RefreshToken = require("../../models/refresh-token.model")
const md5 = require("md5")
const jwt = require("jsonwebtoken")
const mongoose = require("mongoose")
const ForgotPassword = require("../../models/forgot-password.model")
const generateHelper = require("../../helpers/client/generate")
const sendMailHelper = require("../../helpers/client/sendMail")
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

module.exports.registerPost = async (req, res) => {
  const emailExist = await User.findOne({ email: req.body.email, deleted: false })
  if (emailExist) {
    return res.status(400).json({ message: "Email đã tồn tại" })
  }
  req.body.password = md5(req.body.password)
  const user = new User(req.body)
  await user.save()
  const accessToken = generateAccessToken(user.id)
  const refreshToken = await generateRefreshToken(user.id, req.headers["user-agent"], req.ip)
  logActivity({
    userId: user.id,
    action: "REGISTER",
    details: { email: user.email },
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  })
  res.json({
    code: 200,
    message: "Đăng kí tài khoản thành công",
    data: {
      accessToken,
      refreshToken,
      user: { id: user.id, fullName: user.fullName, email: user.email, avatar: user.avatar }
    }
  })
}

module.exports.loginPost = async (req, res) => {
  const email = req.body.email
  const user = await User.findOne({ email, deleted: false })
  if (!user) {
    return res.status(400).json({ message: "Email không tồn tại" })
  }
  if (md5(req.body.password) !== user.password) {
    return res.status(400).json({ message: "Mật khẩu không đúng" })
  }
  await User.updateOne({ _id: user.id }, { statusOnline: "online" })
  _io.once('connection', (socket) => {
    socket.broadcast.emit("SERVER_RETURN_USER_ONLINE", user.id)
  })
  const accessToken = generateAccessToken(user.id)
  const refreshToken = await generateRefreshToken(user.id, req.headers["user-agent"], req.ip)
  logActivity({
    userId: user.id,
    action: "LOGIN",
    details: { email: user.email },
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  })
  res.json({
    code: 200,
    message: "Đăng nhập thành công",
    data: {
      accessToken,
      refreshToken,
      user: { id: user.id, fullName: user.fullName, email: user.email, avatar: user.avatar }
    }
  })
}

module.exports.logout = async (req, res) => {
  await User.updateOne({ _id: res.locals.user.id }, { statusOnline: "offline" })
  await RefreshToken.updateMany(
    { userId: res.locals.user.id, revoked: false },
    { revoked: true, revokedAt: new Date() }
  )
  logActivity({
    userId: res.locals.user.id,
    action: "LOGOUT",
    details: { email: res.locals.user.email },
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  })
  _io.once('connection', (socket) => {
    socket.broadcast.emit("SERVER_RETURN_USER_OFFLINE", res.locals.user.id)
  })
  res.json({ code: 200, message: "Đăng xuất thành công" })
}

module.exports.refreshTokenPost = async (req, res) => {
  const { refreshToken } = req.body
  if (!refreshToken) {
    return res.status(400).json({ message: "Refresh token là bắt buộc" })
  }
  const storedToken = await RefreshToken.findOne({ token: refreshToken })
  if (!storedToken) {
    return res.status(401).json({ message: "Refresh token không hợp lệ" })
  }
  if (storedToken.revoked) {
    return res.status(401).json({ message: "Refresh token đã bị thu hồi" })
  }
  if (storedToken.expiresAt < new Date()) {
    await RefreshToken.updateOne(
      { _id: storedToken._id },
      { revoked: true, revokedAt: new Date() }
    )
    return res.status(401).json({ message: "Refresh token đã hết hạn" })
  }
  const user = await User.findOne({ _id: storedToken.userId, deleted: false })
  if (!user) {
    await RefreshToken.updateOne(
      { _id: storedToken._id },
      { revoked: true, revokedAt: new Date() }
    )
    return res.status(401).json({ message: "Người dùng không tồn tại" })
  }
  await RefreshToken.updateOne(
    { _id: storedToken._id },
    { revoked: true, revokedAt: new Date() }
  )
  const newAccessToken = generateAccessToken(user.id)
  const newRefreshToken = await generateRefreshToken(
    user.id,
    req.headers["user-agent"],
    req.ip
  )
  logActivity({
    userId: user.id,
    action: "REFRESH_TOKEN",
    details: { email: user.email },
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  })
  res.json({
    code: 200,
    message: "Refresh token thành công",
    data: { accessToken: newAccessToken, refreshToken: newRefreshToken }
  })
}

module.exports.info = (req, res) => {
  res.json({
    code: 200,
    data: {
      user: {
        id: res.locals.user.id,
        fullName: res.locals.user.fullName,
        email: res.locals.user.email,
        phone: res.locals.user.phone,
        avatar: res.locals.user.avatar,
        statusOnline: res.locals.user.statusOnline,
        friendList: res.locals.user.friendList,
        requestFriends: res.locals.user.requestFriends,
        acceptFriends: res.locals.user.acceptFriends
      }
    }
  })
}

module.exports.editPatch = async (req, res) => {
  const user = res.locals.user
  const emailExist = await User.findOne({
    _id: { $ne: user._id },
    email: req.body.email,
    deleted: false
  })
  if (emailExist) {
    return res.status(400).json({ message: "Email đã tồn tại" })
  }
  if (req.body.password) {
    req.body.password = md5(req.body.password)
  } else {
    delete req.body.password
  }
  await User.updateOne({ _id: user._id }, req.body)
  logActivity({
    userId: user._id,
    action: "EDIT_PROFILE",
    details: { changedFields: Object.keys(req.body) },
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  })
  res.json({ code: 200, message: "Chỉnh sửa thông tin thành công" })
}

module.exports.forgotPasswordPost = async (req, res) => {
  const email = req.body.email
  const user = await User.findOne({ email, deleted: false })
  if (!user) {
    return res.status(400).json({ message: "Email không tồn tại" })
  }
  await ForgotPassword.deleteMany({ email })
  const otp = generateHelper.generateRandomNumber(6)
  const objectForgotPassword = { email, otp, expiresAt: Date.now() }
  const forgotPassword = new ForgotPassword(objectForgotPassword)
  await forgotPassword.save()
  const subject = "Mã OTP xác minh lấy lại mật khẩu"
  const html = `Mã OTP xác minh lấy lại mật khẩu là <b>${otp}</b>. Thời hạn sử dụng là 3 phút. Lưu ý không được để lộ mã OTP`
  logActivity({
    userId: user.id,
    action: "FORGOT_PASSWORD",
    details: { email },
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  })
  sendMailHelper.sendMail(email, subject, html)
  res.json({ code: 200, message: "Mã OTP đã được gửi đến email của bạn", data: { email } })
}

module.exports.otpPasswordPost = async (req, res) => {
  const email = req.body.email
  const otp = req.body.otp
  const result = await ForgotPassword.findOne({ email, otp })
  if (!result) {
    return res.status(400).json({ message: "OTP không đúng" })
  }
  const user = await User.findOne({ email, deleted: false })
  logActivity({
    userId: user.id,
    action: "OTP_VERIFIED",
    details: { email },
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  })
  const accessToken = generateAccessToken(user.id)
  const refreshToken = await generateRefreshToken(user.id, req.headers["user-agent"], req.ip)
  res.json({
    code: 200,
    message: "Xác thực OTP thành công",
    data: { accessToken, refreshToken }
  })
}

module.exports.resetPasswordPost = async (req, res) => {
  const password = req.body.password
  await User.updateOne({ _id: res.locals.user.id }, { password: md5(password) })
  logActivity({
    userId: res.locals.user.id,
    action: "RESET_PASSWORD",
    details: { email: res.locals.user.email },
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  })
  res.json({ code: 200, message: "Đổi mật khẩu thành công" })
}
