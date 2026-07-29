const formSendData = document.querySelector(".chat-input-area .inner-form")
let selectedFiles = []

if(formSendData){
  formSendData.addEventListener("submit", async (e)=>{
    e.preventDefault()
    const content = e.target.elements.content.value
    let images = []

    if(selectedFiles.length > 0){
      const formData = new FormData() // tạo một đối tượng formdata mới chứa dữ liệu gửi lên server
      selectedFiles.forEach(file => formData.append("images", file))
      try {
        const response = await fetch("/chat/upload-images", { // gửi request đến server
          method: "POST",
          body: formData
        })
        const data = await response.json()// chuyển response từ json thành object
        images = data.images || []
      } catch(err) {
        console.error("Upload failed", err)
      }
      selectedFiles = []
      if(fileInput) fileInput.value = ""
      if(imagePreview){
        imagePreview.style.display = "none"
        imagePreview.innerHTML = ""
      }
    }

    if(content || images.length > 0){
      socket.emit("CLIENT_SEND_MESSAGE", { content, images })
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

// File upload handling
const fileInput = document.querySelector("input[type='file'][name='images']")
const attachBtn = document.querySelector(".btn-attach")
const imagePreview = document.querySelector(".image-preview")

if(attachBtn && fileInput){
  attachBtn.addEventListener("click", ()=>{
    fileInput.click()
  })

  fileInput.addEventListener("change", ()=>{
    selectedFiles = Array.from(fileInput.files)
    renderPreview()
  })
}

function renderPreview(){
  if(!imagePreview) return
  imagePreview.innerHTML = ""
  if(selectedFiles.length === 0){
    imagePreview.style.display = "none"
    return
  }
  imagePreview.style.display = "flex"
  selectedFiles.forEach((file, index)=>{
    const reader = new FileReader()
    const previewItem = document.createElement("div")
    previewItem.classList.add("preview-item")
    const img = document.createElement("img")
    reader.onload = (e)=>{// sự kiện của FileReader, tự động chạy sau khi FileReader đọc xong
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
    const removeBtn = document.createElement("button")
    removeBtn.classList.add("preview-remove")
    removeBtn.innerHTML = "&times;" // &times là kí tự x
    removeBtn.addEventListener("click", ()=>{
      selectedFiles.splice(index, 1) // bắt đầu xóa 1 phần tử từ vị trí index
      renderPreview() // gọi lại preview
      const dt = new DataTransfer()
      selectedFiles.forEach(f => dt.items.add(f))
      fileInput.files = dt.files
    })
    previewItem.appendChild(img)
    previewItem.appendChild(removeBtn)
    imagePreview.appendChild(previewItem)
  })
}

// Message actions (three-dot menu)
document.addEventListener("click", (e)=>{
  const moreBtn = e.target.closest(".btn-more")
  if(moreBtn){
    e.stopPropagation()
    const actions = moreBtn.closest(".message-actions")
    const isOpen = actions.classList.contains("open")
    document.querySelectorAll(".message-actions.open").forEach(el => el.classList.remove("open"))
    if(!isOpen) actions.classList.add("open")
    return
  }

  const menuItem = e.target.closest(".menu-item")
  if(menuItem){
    const action = menuItem.dataset.action
    const messageWrapper = menuItem.closest(".message-wrapper")
    if(!messageWrapper) return
    const messageId = messageWrapper.getAttribute("message-id")

    menuItem.closest(".message-actions").classList.remove("open")

    if(action === "delete"){
      socket.emit("CLIENT_DELETE_MESSAGE", messageId)
    }
    else if(action === "recall"){
      socket.emit("CLIENT_RECALL_MESSAGE", messageId)
    }
    else if(action === "copy"){
      // TODO
    }
    return
  }

  document.querySelectorAll(".message-actions.open").forEach(el => el.classList.remove("open"))
})

socket.on("SERVER_RETURN_ERROR", (data)=>{
  alert(data.message)
})

socket.on("SERVER_RETURN_RECALL_MESSAGE", (data)=>{
  const wrapper = document.querySelector(`.message-wrapper[message-id="${data.messageId}"]`)
  if(!wrapper) return
  const myId = document.querySelector("[my-id]")
  const userId = myId ? myId.getAttribute("my-id") : ""
  const isMine = userId == data.userId
  wrapper.className = `message-wrapper ${isMine ? "outgoing" : "incoming"}`
  wrapper.removeAttribute("message-id")
  wrapper.innerHTML = `
    <div class="message-content">
      <div class="message-recalled">
        <i class="fa-solid fa-rotate-left"></i>
        <span>${isMine ? "Bạn" : data.fullName} đã thu hồi một tin nhắn</span>
      </div>
    </div>
  `
})

socket.on("SERVER_RETURN_DELETE_MESSAGE", (data)=>{
  const messageWrapper = document.querySelector(`.message-wrapper[message-id="${data.messageId}"]`)
  if(messageWrapper){
    messageWrapper.style.transition = "opacity 0.3s, transform 0.3s"
    messageWrapper.style.opacity = "0"
    messageWrapper.style.transform = "scale(0.8)"
    setTimeout(()=>{
      messageWrapper.remove()
    }, 300)
  }
})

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
  messageWrapper.setAttribute("message-id", data.messageId)

  let imagesHtml = ""
  if(data.images && data.images.length > 0){
    imagesHtml += `<div class="message-images">`
    data.images.forEach(url => {
      imagesHtml += `<img src="${url}" alt="Image">`
    })
    imagesHtml += `</div>`
  }

  const recallBtn = userId == data.userId
    ? `<button class="menu-item" data-action="recall"><i class="fa-solid fa-rotate-left"></i><span>Thu hồi</span></button>`
    : ""

  messageWrapper.innerHTML = 
  `
  ${senderHtml}
  <div class="message-content">
    ${data.content ? `<div class="message-bubble">${data.content}</div>` : ""}
    ${imagesHtml}
    <div class="message-actions">
      <button class="btn-more" type="button"><i class="fa-solid fa-ellipsis-vertical"></i></button>
      <div class="message-menu">
        <button class="menu-item" data-action="copy"><i class="fa-regular fa-copy"></i><span>Sao chép</span></button>
        ${recallBtn}
        <button class="menu-item" data-action="delete"><i class="fa-regular fa-trash-can"></i><span>Xóa</span></button>
      </div>
    </div>
  </div>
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
