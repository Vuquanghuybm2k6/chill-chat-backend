require('dotenv').config()
const express = require('express')
const app = express()
const port = process.env.PORT

const routeClient = require("./routes/client/index.route")

// Kết nối với db
const database = require("./config/database")
database.connect()
// End Kết nối với db

// Flash
const session = require("express-session")
const cookieParser = require("cookie-parser")
var flash = require('express-flash') 
app.use(cookieParser('keyboard cat'));
app.use(session({ 
  secret: 'keyboard cat',
  resave: false,
  saveUninitialized: true,
  cookie: {
    maxAge: 60000
  }
}));
app.use(flash());
// End Flash

// Giả phương thức
var methodOverride = require('method-override')
app.use(methodOverride('_method'))
// End Giả phương thức

// Body Parser
const bodyParser = require('body-parser')
app.use(bodyParser.urlencoded({extended : false}))
// End Body Parser

const http = require("http")
const { Server } = require("socket.io")
const jwtHelper = require("./helpers/client/jwt")
// Socket io
const server = http.createServer(app)
const io = new Server(server)
global._io = io

io.use((socket, next) => {
  const token = socket.handshake.auth.token
  if (!token) {
    return next(new Error("Authentication required"))
  }
  try {
    const decoded = jwtHelper.verifyAccessToken(token)
    socket.userId = decoded.userId
    next()
  } catch (err) {
    return next(new Error("Invalid access token"))
  }
})

const userSockets = {}
global._userSockets = userSockets

io.on("connection", (socket) => {
  if (!userSockets[socket.userId]) userSockets[socket.userId] = []
  userSockets[socket.userId].push(socket.id)

  socket.on("disconnect", () => {
    const list = userSockets[socket.userId]
    if (list) {
      userSockets[socket.userId] = list.filter(id => id !== socket.id)
      if (userSockets[socket.userId].length === 0) delete userSockets[socket.userId]
    }
  })
})
// End Socket io

const passport = require("./config/passport")
app.use(passport.initialize())

app.set("views", `${__dirname}/views`)
app.set("view engine", `pug`)

app.use(express.static("./public"))

routeClient(app)

// 404
app.use((req,res)=>{
  res.status(404).render("client/pages/errors/404",{
    pagetitle: "404 Not Found"
  })
})
// End 404

server.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})
