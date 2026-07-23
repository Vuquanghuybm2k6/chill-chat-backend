require('dotenv').config()
const express = require('express')
const app = express()
const port = process.env.PORT || 3000
const cors = require('cors')
const http = require("http")
const { Server } = require("socket.io")
const jwt = require('jsonwebtoken')
const User = require('./models/user.model')

const database = require("./config/database")
database.connect()

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
}))

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    methods: ["GET", "POST"]
  }
})

io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token
  if (!token) return next(new Error("Unauthorized"))
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findOne({ tokenUser: decoded.tokenUser, deleted: false })
    if (!user) return next(new Error("Unauthorized"))
    socket.user = user
    next()
  } catch (error) {
    next(new Error("Unauthorized"))
  }
})

global._io = io

const routeClient = require("./routes/client/index.route")
routeClient(app)

const chatSocket = require("./sockets/client/chat.socket")
chatSocket(io)
const usersSocket = require("./sockets/client/users.socket")
usersSocket(io)

app.use((req, res) => {
  res.status(404).json({ message: "404 Not Found" })
})

server.listen(port, () => {
  console.log(`App listening on port ${port}`)
})
