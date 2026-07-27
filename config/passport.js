const passport = require("passport")
const User = require("../models/user.model")

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  const GoogleStrategy = require("passport-google-oauth20").Strategy
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || "/auth/google/callback"
  }, async (accessToken, refreshToken, profile, done) => {
  try {
    let user = await User.findOne({
      provider: "google",
      providerId: profile.id,
      deleted: false
    })
    if (!user) {
      user = await User.findOne({ email: profile.emails?.[0]?.value, deleted: false })
      if (user) {
        user.provider = "google"
        user.providerId = profile.id
        if (!user.avatar) user.avatar = profile.photos?.[0]?.value
        await user.save()
      } else {
        user = await User.create({
          fullName: profile.displayName,
          email: profile.emails?.[0]?.value,
          avatar: profile.photos?.[0]?.value,
          provider: "google",
          providerId: profile.id
        })
      }
    }
    done(null, user)
  } catch (error) {
    done(error, null)
  }
}))
}

module.exports = passport
