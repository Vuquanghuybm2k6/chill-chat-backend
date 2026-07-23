const User = require("../../models/user.model")
const md5 = require("md5")
const jwt = require("jsonwebtoken")
const ForgotPassword = require("../../models/forgot-password.model")
const generateHelper = require("../../helpers/client/generate")
const sendMailHelper = require("../../helpers/client/sendMail")

module.exports.registerPost = async (req, res) => {
  const emailExist = await User.findOne({ email: req.body.email, deleted: false })
  if (emailExist) {
    return res.status(400).json({ message: "Email đã tồn tại" })
  }
  req.body.password = md5(req.body.password)
  const user = new User(req.body)
  await user.save()
  const token = jwt.sign({ tokenUser: user.tokenUser }, process.env.JWT_SECRET, { expiresIn: "7d" })
  res.json({
    code: 200,
    message: "Đăng kí tài khoản thành công",
    data: { token, user: { id: user.id, fullName: user.fullName, email: user.email, avatar: user.avatar } }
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
  const token = jwt.sign({ tokenUser: user.tokenUser }, process.env.JWT_SECRET, { expiresIn: "7d" })
  res.json({
    code: 200,
    message: "Đăng nhập thành công",
    data: { token, user: { id: user.id, fullName: user.fullName, email: user.email, avatar: user.avatar } }
  })
}

module.exports.logout = async (req, res) => {
  await User.updateOne({ _id: res.locals.user.id }, { statusOnline: "offline" })
  _io.once('connection', (socket) => {
    socket.broadcast.emit("SERVER_RETURN_USER_OFFLINE", res.locals.user.id)
  })
  res.json({ code: 200, message: "Đăng xuất thành công" })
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
  const token = jwt.sign({ tokenUser: user.tokenUser }, process.env.JWT_SECRET, { expiresIn: "7d" })
  res.json({ code: 200, message: "Xác thực OTP thành công", data: { token } })
}

module.exports.resetPasswordPost = async (req, res) => {
  const password = req.body.password
  const tokenUser = res.locals.user.tokenUser
  await User.updateOne({ tokenUser }, { password: md5(password) })
  res.json({ code: 200, message: "Đổi mật khẩu thành công" })
}
