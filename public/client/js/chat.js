const formSendData = document.querySelector(".chat-input-area .inner-form")
if(formSendData){
  formSendData.addEventListener("submit", (e)=>{
    e.preventDefault()
    const content = e.target.elements.content.value
    if(content){
      socket.emit("CLIENT_SEND_MESSAGE", content)
      e.target.elements.content.value = ""
    }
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
  body.appendChild(messageWrapper)
  body.scrollTop = body.scrollHeight
})

// Auto scroll to bottom
const chatMessages = document.querySelector(".chat-messages")
if(chatMessages){
  chatMessages.scrollTop = chatMessages.scrollHeight
}
