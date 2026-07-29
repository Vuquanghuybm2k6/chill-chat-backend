const passport = require("passport")
const GoogleStrategy = require("passport-google-oauth20").Strategy
const User = require("../models/user.model")
const bcrypt = require("bcrypt")

passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const email = profile.emails?.[0]?.value
    if (!email) {
      return done(new Error("No email from Google"), null)
    }
    let user = await User.findOne({ email, deleted: false })
    if (!user) {
      user = new User({
        fullName: profile.displayName,
        email,
        avatar: profile.photos?.[0]?.value || "",
        password: await bcrypt.hash(Math.random().toString(36), 10),
        statusOnline: "online"
      })
      await user.save()
    }
    return done(null, user)
  } catch (err) {
    return done(err, null)
  }
}))

module.exports = passport
