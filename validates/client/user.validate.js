module.exports.loginPost = (req, res, next) => {
  if (!req.body.email) return res.status(400).json({ message: "Vui lòng nhập email" })
  if (!req.body.password) return res.status(400).json({ message: "Vui lòng nhập mật khẩu" })
  next()
}

module.exports.forgotPasswordPost = (req, res, next) => {
  if (!req.body.email) return res.status(400).json({ message: "Vui lòng nhập email" })
  next()
}

module.exports.otpPasswordPost = (req, res, next) => {
  if (!req.body.otp) return res.status(400).json({ message: "Vui lòng nhập mã otp" })
  next()
}

module.exports.resetPasswordPost = (req, res, next) => {
  if (!req.body.password) return res.status(400).json({ message: "Mật khẩu không được để trống" })
  if (!req.body.confirmPassword) return res.status(400).json({ message: "Vui lòng xác nhận lại mật khẩu" })
  if (req.body.password !== req.body.confirmPassword) return res.status(400).json({ message: "Xác nhận mật khẩu không trùng khớp" })
  next()
}
