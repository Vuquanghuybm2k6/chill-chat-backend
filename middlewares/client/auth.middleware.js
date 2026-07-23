const jwt = require('jsonwebtoken')
const User = require("../../models/user.model")

module.exports.auth = async (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: "Unauthorized" })
  }
  try {
    const token = authHeader.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findOne({
      tokenUser: decoded.tokenUser,
      deleted: false
    })
    if (!user) {
      return res.status(401).json({ message: "Unauthorized" })
    }
    res.locals.user = user
    next()
  } catch (error) {
    return res.status(401).json({ message: "Unauthorized" })
  }
}
