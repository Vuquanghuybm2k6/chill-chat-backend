const User = require("../../models/user.model")
const bcrypt = require("bcrypt")
const ForgotPassword = require("../../models/forgot-password.model")
const RefreshToken = require("../../models/refresh-token.model")
const generateHelper = require("../../helpers/client/generate")
const sendMailHelper = require("../../helpers/client/sendMail")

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

// [GET]: /user/register
module.exports.register = (req, res) => {
  if(res.locals.user){
    return res.redirect("/")
  }
  res.render("client/pages/user/register",{
    pageTitle: "Đăng kí tài khoản"
  })
}

// [POST]: /user/register
module.exports.registerPost = async (req, res) => {
  const emailExist = await User.findOne({email: req.body.email, deleted: false})
  if(emailExist){
    req.flash("error", "Emai đã tồn tại")
    return res.redirect(req.get("Referer"))
  }
  else{
    req.body.password = await bcrypt.hash(req.body.password, 10)
    const user = new User(req.body)
    await user.save()
    await setRefreshTokenCookie(user.id, req, res)
    req.flash("success", "Đăng kí tài khoản thành công")
    res.redirect("/")
  }
}

// [GET]: /user/login
module.exports.login = (req, res) => {
  if(res.locals.user){
    return res.redirect("/")
  }
  res.render("client/pages/user/login",{
    pageTitle: "Đăng nhập tài khoản"
  })
}

// [POST]: /user/login
module.exports.loginPost = async (req, res) => {
  const email = req.body.email
  const user = await User.findOne({email: email, deleted: false})
  if(!user){
    req.flash("error", "Email không tồn tại")
    res.redirect("/user/login")
  }
  else{
    if(await bcrypt.compare(req.body.password, user.password)){
      await setRefreshTokenCookie(user.id, req, res)
      await User.updateOne({
        _id: user.id
      },{statusOnline:"online"})
      req.flash("success", "Đăng nhập thành công")
      res.redirect("/")
    }
    else{
      req.flash("error", "Đăng nhập thất bại")
      res.redirect(req.get("Referer"))
    }
  }
}

// [POST]: /user/logout
module.exports.logout = async (req, res) => {
  const refreshTokenCookie = req.cookies.refreshToken
  if (refreshTokenCookie) {
    await RefreshToken.updateOne({ token: refreshTokenCookie }, { revoked: true, revokedAt: new Date() })
  }
  res.clearCookie("refreshToken")

  // Chỉ set offline khi đây là thiết bị cuối cùng đang kết nối
  // (nếu còn thiết bị/socket khác của cùng tài khoản thì giữ nguyên online)
  const userId = res.locals.user.id
  const remainingSockets = _userSockets[userId] || []
  if (remainingSockets.length <= 1) {
    await User.updateOne({ _id: userId }, { statusOnline: "offline" })
    _io.emit("SERVER_RETURN_USER_OFFLINE", userId)
  }
  res.redirect("/user/login")
}

// [POST]: /user/refresh-token
module.exports.refreshToken = async (req, res) => {
  const refreshTokenCookie = req.cookies.refreshToken
  if (!refreshTokenCookie) {
    return res.status(401).json({ error: "No refresh token" })
  }
  try {
    const refreshDoc = await RefreshToken.findOne({
      token: refreshTokenCookie,
      revoked: false,
      expiresAt: { $gt: new Date() }
    })
    if (!refreshDoc) {
      return res.status(401).json({ error: "Invalid refresh token" })
    }
    // Revoke old token (rotation)
    await RefreshToken.updateOne({ _id: refreshDoc._id }, { revoked: true, revokedAt: new Date() })
    // Create new refresh token
    const newToken = generateHelper.generateRandomString(40)
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    const newRefreshDoc = new RefreshToken({
      userId: refreshDoc.userId,
      token: newToken,
      userAgent: req.headers["user-agent"] || "",
      ip: req.ip || req.connection.remoteAddress,
      expiresAt
    })
    await newRefreshDoc.save()
    res.cookie("refreshToken", newToken, {
      httpOnly: true,
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000
    })
    const jwtHelper = require("../../helpers/client/jwt")
    const accessToken = jwtHelper.generateAccessToken(refreshDoc.userId)
    res.json({ accessToken })
  } catch (error) {
    res.status(500).json({ error: "Server error" })
  }
}

// [GET]: /user/info
module.exports.info = (req, res) => {
  res.render("client/pages/user/info",{
    pageTitle: "Thông tin cá nhân"
  })
}

// [GET]: /user/edit
module.exports.edit = (req, res) => {
  res.render("client/pages/user/edit",{
    pageTitle: "Chỉnh sửa thông tin cá nhân"
  })
}

// [PATCH]: /user/edit
module.exports.editPatch = async (req, res) => {
  const user = res.locals.user
  const emailExist = await User.findOne({_id:{
    $ne: user._id
  },
    email: req.body.email,
    deleted: false
  })
  if(!emailExist){
    if(req.body.password){
      req.body.password = await bcrypt.hash(req.body.password, 10)
    }
    else{
      delete req.body.password
    }
    await User.updateOne({_id: user._id}, req.body)
    req.flash("success", "Chỉnh sửa thông tin thành công")
    res.redirect(req.get("Referer"))
  }
  else{
    req.flash("error", "Email đã tồn tại")
    res.redirect(req.get("Referer"))
  }
}

// [GET]: /user/password/forgot
module.exports.forgotPassword = async(req,res) =>{
  if(res.locals.user){
    return res.redirect("/")
  }
  res.render("client/pages/user/forgot-password",{
    pageTitle: "Lấy lại mật khẩu"
  })
}

// [POST]: /user/password/forgot
module.exports.forgotPasswordPost = async(req,res) =>{
  const email = req.body.email
  const user = await User.findOne({email: email, deleted: false})
  if(!user){
    req.flash("error","Email không tồn tại")
    return res.redirect(req.get("Referer"))
  }
  await ForgotPassword.deleteMany({email})
  const otp = generateHelper.generateRandomNumber(6)
  const objectForgotPassword = {
    email: email,
    otp: otp,
    expiresAt: Date.now()
  }
  const forgotPassword = new ForgotPassword(objectForgotPassword)
  await forgotPassword.save()
  const subject = `Mã OTP xác minh lấy lại mật khẩu`
  const html = `Mã OTP xác minh lấy lại mật khẩu là <b>${otp}</b>. Thời hạn sử dụng là 3 phút. Lưu ý không được để lộ mã OTP`
  sendMailHelper.sendMail(email, subject, html)
  res.redirect(`/user/password/otp?email=${email}`)
}

// [GET]: /user/password/otp
module.exports.otpPassword = async(req,res) =>{
  const email = req.query.email
  console.log(email)
  res.render("client/pages/user/otp-password",{
    pageTitle: "Nhập mã OTP",
    email:email
  })
}

// [POST]: /user/password/otp
module.exports.otpPasswordPost = async(req,res) =>{
  const email = req.body.email
  const otp = req.body.otp
  const result = await ForgotPassword.findOne({
    email: email,
    otp: otp
  })
  if(!result){
    req.flash("error","OTP không đúng")
    return res.redirect(req.get("Referer"))
  }
  const user = await User.findOne({
    email: email,
    deleted: false
  })
  await setRefreshTokenCookie(user.id, req, res)
  res.redirect("/user/password/reset")
}

// [GET]: /user/password/reset
module.exports.resetPassword = async(req,res) =>{
  res.render("client/pages/user/reset-password",{
    pageTitle: "Đổi mật khẩu",
  })
}

// [POST]: /user/password/reset
module.exports.resetPasswordPost = async(req,res) =>{
  const password = req.body.password
  const refreshTokenCookie = req.cookies.refreshToken
  const refreshDoc = await RefreshToken.findOne({
    token: refreshTokenCookie,
    revoked: false
  })
  if(refreshDoc){
    await User.updateOne({
      _id: refreshDoc.userId
    },{
      password: await bcrypt.hash(password, 10)
    })
    await RefreshToken.updateMany({ userId: refreshDoc.userId }, { revoked: true, revokedAt: new Date() })
    await setRefreshTokenCookie(refreshDoc.userId, req, res)
  }
  req.flash("success", "Đổi mật khẩu thành công")
  res.redirect("/")
}
