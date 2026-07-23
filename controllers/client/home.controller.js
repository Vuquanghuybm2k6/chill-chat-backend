module.exports.index = (req, res) => {
  if (res.locals.user) {
    return res.json({
      code: 200,
      message: "Logged in",
      data: {
        user: {
          id: res.locals.user.id,
          fullName: res.locals.user.fullName,
          email: res.locals.user.email,
          avatar: res.locals.user.avatar
        }
      }
    })
  }
  res.json({ code: 200, message: "Welcome to Chat App API" })
}
