const jwt = require("jsonwebtoken")

module.exports.generateAccessToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "15m" })
}

module.exports.verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET)
}
