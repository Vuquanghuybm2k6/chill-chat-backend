const formSendData = document.querySelector(".chat-input-area .inner-form")
if(formSendData){
  formSendData.addEventListener("submit", (e)=>{
    e.preventDefault()
    const content = e.target.elements.content.value
    if(content){
      socket.emit("CLIENT_SEND_MESSAGE", content)
      e.target.elements.content.value = ""
      socket.emit("CLIENT_STOP_TYPING")
    }
  })
}

// Typing indicator
let typingTimer
const inputMessage = document.querySelector(".chat-input-area input[name='content']")
if(inputMessage){
  inputMessage.addEventListener("input", ()=>{
    socket.emit("CLIENT_TYPING")
    clearTimeout(typingTimer)
    typingTimer = setTimeout(()=>{
      socket.emit("CLIENT_STOP_TYPING")
    }, 1000)
  })
}

socket.on("SERVER_RETURN_MESSAGE", (data)=>{
  const myId = document.querySelector("[my-id]")
  if(!myId) return
  const userId = myId.getAttribute("my-id")
  const body = document.querySelector(".chat-messages")
  const messageWrapper = document.createElement("div")
  let senderHtml = ""
  if(userId == data.userId){
    messageWrapper.classList.add("message-wrapper", "outgoing")
  }
  else{
    messageWrapper.classList.add("message-wrapper", "incoming")
    senderHtml = `<div class="message-sender">${data.fullName}</div>`
  }
  messageWrapper.innerHTML = 
  `
  ${senderHtml}
  <div class="message-bubble">${data.content}</div>
  `
  const typingIndicator = body.querySelector(".chat-typing")
  if(typingIndicator){
    body.insertBefore(messageWrapper, typingIndicator)
  } else {
    body.appendChild(messageWrapper)
  }
  body.scrollTop = body.scrollHeight
})

socket.on("SERVER_RETURN_TYPING", (data)=>{
  const myId = document.querySelector("[my-id]")
  if(!myId) return
  const userId = myId.getAttribute("my-id")
  if(userId == data.userId) return

  const typingIndicator = document.querySelector(".chat-typing")
  if(typingIndicator){
    typingIndicator.innerHTML = `<div class="typing-dots"><span></span><span></span><span></span></div><span class="typing-name">${data.fullName} đang nhập...</span>`
    typingIndicator.style.display = "flex"
    const chatMessages = document.querySelector(".chat-messages")
    if(chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight
  }
})

socket.on("SERVER_RETURN_STOP_TYPING", (data)=>{
  const myId = document.querySelector("[my-id]")
  if(!myId) return
  const userId = myId.getAttribute("my-id")
  if(userId == data.userId) return

  const typingIndicator = document.querySelector(".chat-typing")
  if(typingIndicator){
    typingIndicator.style.display = "none"
  }
})

// Auto scroll to bottom
const chatMessages = document.querySelector(".chat-messages")
if(chatMessages){
  chatMessages.scrollTop = chatMessages.scrollHeight
}
