require('dotenv').config()
const express = require('express')
const app = express()
const port = process.env.PORT
const User = require("./models/user.model")
const routeClient = require("./routes/client/index.route")

// Kết nối với db
const database = require("./config/database")
database.connect()
// End Kết nối với db
User.updateMany({}, { statusOnline: "offline" }).catch(() => {})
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
const io = new Server(server) // gắn socket io vào server vừa tạo
global._io = io  // lưu io thành biến toàn cục để có thể sử dụng ở các file khác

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

const userSockets = {} // lưu socket đang kết nối của từng user
global._userSockets = userSockets

io.on("connection", (socket) => {
  const wasOnline = !!(userSockets[socket.userId] && userSockets[socket.userId].length > 0) // !! là chuyển giá trị sang boolean
  if (!userSockets[socket.userId]) userSockets[socket.userId] = []
  userSockets[socket.userId].push(socket.id)

  // Socket đầu tiên → user lên online + báo realtime
  if (!wasOnline) {
    User.updateOne({ _id: socket.userId }, { statusOnline: "online" }).catch(() => {})
    _io.emit("SERVER_RETURN_USER_ONLINE", socket.userId)
  }

  socket.on("disconnect", () => {
    const list = userSockets[socket.userId]
    if (list) {
      userSockets[socket.userId] = list.filter(id => id !== socket.id)
      // Mất socket cuối cùng → user xuống offline + báo realtime
      if (userSockets[socket.userId].length === 0) {
        delete userSockets[socket.userId]
        User.updateOne({ _id: socket.userId }, { statusOnline: "offline" }).catch(() => {})
        _io.emit("SERVER_RETURN_USER_OFFLINE", socket.userId)
      }
    }
  })

  socket.on("CLIENT_JOIN_ROOM", ({ roomChatId, fullName, avatar }) => {
    socket.data.roomChatId = roomChatId
    socket.data.fullName = fullName
    socket.data.avatar = avatar
    socket.join(roomChatId)
  })

  require("./sockets/client/chat.socket")(socket)
  require("./sockets/client/users.socket")(socket)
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
