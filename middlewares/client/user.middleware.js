const jwt = require('jsonwebtoken')
const User = require("../../models/user.model")

module.exports.infoUser = async (req, res, next) => {
  const authHeader = req.headers.authorization
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1]
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      const user = await User.findOne({
        tokenUser: decoded.tokenUser,
        deleted: false
      })
      if (user) {
        res.locals.user = user
      }
    } catch (error) {
      // ignore
    }
  }
  next()
}
