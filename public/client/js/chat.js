const formSendData = document.querySelector(".chat-input-area .inner-form")
let selectedFiles = []

// Tự join room chat hiện tại khi mở trang chat (server dùng để broadcast đúng phòng)
const chatPanel = document.querySelector(".chat-messages")
const roomChatId = chatPanel ? chatPanel.getAttribute("room-chat-id") : ""
if (roomChatId) {
  socket.emit("CLIENT_JOIN_ROOM", {
    roomChatId: roomChatId,
    fullName: chatPanel.getAttribute("my-name") || "",
    avatar: chatPanel.getAttribute("my-avatar") || ""
  })
}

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
    else if(action === "edit"){
      enterEditMode(messageWrapper)
    }
    else if(action === "copy"){
      // TODO
    }
    return
  }

  document.querySelectorAll(".message-actions.open").forEach(el => el.classList.remove("open"))
})

// Edit mode
function enterEditMode(wrapper){
  const bubble = wrapper.querySelector(".message-bubble")
  if(!bubble) return
  const currentText = bubble.querySelector("span")?.textContent || bubble.textContent

  const bubbleWidth = bubble.offsetWidth
  const bubbleHeight = bubble.offsetHeight
  bubble.classList.add("editing")
  bubble.style.width = bubbleWidth + "px"
  bubble.style.height = bubbleHeight + "px"
  bubble.innerHTML = `<textarea class="edit-input">${currentText}</textarea>`

  const input = bubble.querySelector(".edit-input")
  if(!input) return
  input.focus()
  input.setSelectionRange(input.value.length, input.value.length)

  const messageId = wrapper.getAttribute("message-id")

  function saveEdit(){
    const newContent = input.value.trim()
    if(newContent && newContent !== currentText.trim()){
      socket.emit("CLIENT_EDIT_MESSAGE", { messageId, content: newContent })
    } else {
      revertBubble(bubble, currentText)
    }
  }

  function revertBubble(bubble, text){
    const edited = bubble.querySelector(".edited-badge")
    const badgeHtml = edited ? `<span class="edited-badge">(đã chỉnh sửa)</span>` : ""
    bubble.classList.remove("editing")
    bubble.style.width = ""
    bubble.style.height = ""
    bubble.innerHTML = `<span>${text}</span>${badgeHtml}`
  }

  function autoResize(){
    input.style.height = "auto"
    input.style.height = input.scrollHeight + "px"
    bubble.style.height = (input.scrollHeight + 20) + "px"
  }

  input.addEventListener("input", autoResize)

  input.addEventListener("keydown", (e)=>{
    if(e.key === "Enter" && !e.shiftKey){
      e.preventDefault()
      input.blur()
    }
    if(e.key === "Escape"){
      revertBubble(bubble, currentText)
    }
  })

  input.addEventListener("blur", saveEdit)
}

socket.on("SERVER_RETURN_EDIT_MESSAGE", (data)=>{
  const wrapper = document.querySelector(`.message-wrapper[message-id="${data.messageId}"]`)
  if(!wrapper) return
  const bubble = wrapper.querySelector(".message-bubble")
  if(!bubble) return
  bubble.classList.remove("editing")
  bubble.style.width = ""
  bubble.style.height = ""
  bubble.innerHTML = `<span>${data.content}</span><span class="edited-badge">(đã chỉnh sửa)</span>`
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

  if(data.isSystem){
    const body = document.querySelector(".chat-messages")
    if(!body) return
    const systemEl = document.createElement("div")
    systemEl.className = "system-message"
    systemEl.textContent = data.content
    const typingIndicator = body.querySelector(".chat-typing")
    if(typingIndicator){
      body.insertBefore(systemEl, typingIndicator)
    } else {
      body.appendChild(systemEl)
    }
    body.scrollTop = body.scrollHeight
    return
  }

  const userId = myId.getAttribute("my-id")
  if (window.moveConversationToTop) {
    const chatMessagesEl = document.querySelector(".chat-messages")
    const isGroup = chatMessagesEl && chatMessagesEl.getAttribute("room-type") === "group"
    let preview = data.content || ""
    if (!preview && data.images && data.images.length > 0) preview = "[Hình ảnh]"
    if (isGroup && preview && data.userId != userId && data.fullName) {
      preview = `${data.fullName}: ${preview}`
    }
    window.moveConversationToTop({
      roomChatId: data.room_chat_id,
      fullName: data.fullName,
      isGroup,
      preview
    })
  }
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

  const ownerBtns = userId == data.userId
    ? `<button class="menu-item" data-action="edit"><i class="fa-regular fa-pen-to-square"></i><span>Chỉnh sửa</span></button>
       <button class="menu-item" data-action="recall"><i class="fa-solid fa-rotate-left"></i><span>Thu hồi</span></button>`
    : ""

  messageWrapper.innerHTML = 
  `
  ${senderHtml}
  <div class="message-content">
    ${data.content ? `<div class="message-bubble"><span>${data.content}</span></div>` : ""}
    ${imagesHtml}
    <div class="message-actions">
      <button class="btn-more" type="button"><i class="fa-solid fa-ellipsis-vertical"></i></button>
      <div class="message-menu">
        <button class="menu-item" data-action="copy"><i class="fa-regular fa-copy"></i><span>Sao chép</span></button>
        ${ownerBtns}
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

// Group info modal
const btnGroupInfo = document.querySelector(".btn-group-info")
const groupInfoModal = document.querySelector(".group-info-modal")
if(btnGroupInfo && groupInfoModal){
  btnGroupInfo.addEventListener("click", ()=>{
    groupInfoModal.classList.add("show")
  })
  const closeModal = () => {
    groupInfoModal.classList.remove("show")
    const membersView = document.querySelector("#groupMembersView")
    const addMemberView = document.querySelector("#groupAddMemberView")
    if(membersView) membersView.style.display = ""
    if(addMemberView) addMemberView.classList.remove("show")
  }
  const closeBtn = groupInfoModal.querySelector(".group-info-close")
  if(closeBtn) closeBtn.addEventListener("click", closeModal)
  const backdrop = groupInfoModal.querySelector(".group-info-backdrop")
  if(backdrop) backdrop.addEventListener("click", closeModal)
}

// Toggle between member list and add-member view
const btnAddMember = document.querySelector(".btn-add-member")
const groupMembersView = document.querySelector("#groupMembersView")
const groupAddMemberView = document.querySelector("#groupAddMemberView")
if(btnAddMember && groupMembersView && groupAddMemberView){
  btnAddMember.addEventListener("click", ()=>{
    groupMembersView.style.display = "none"
    groupAddMemberView.classList.add("show")
  })
  const backBtn = groupAddMemberView.querySelector(".group-add-member-back")
  if(backBtn){
    backBtn.addEventListener("click", ()=>{
      groupAddMemberView.classList.remove("show")
      groupMembersView.style.display = ""
    })
  }
}

// Change group avatar (click overlay -> pick file -> auto submit)
const avatarForm = document.querySelector(".group-avatar-form")
if(avatarForm){
  const avatarInput = avatarForm.querySelector("input[type='file']")
  const overlay = avatarForm.querySelector(".group-avatar-overlay")
  if(avatarInput && overlay){
    overlay.addEventListener("click", ()=>{
      avatarInput.click()
    })
    avatarInput.addEventListener("change", ()=>{
      if(avatarInput.files.length > 0){
        avatarForm.submit()
      }
    })
  }
}

// Real-time update group avatar
socket.on("SERVER_RETURN_ROOM_AVATAR", (data)=>{
  const headerImg = document.querySelector(".chat-header .chat-header-avatar img")
  if(headerImg) headerImg.src = data.avatar
  const modalImg = document.querySelector(".group-info-avatar img")
  if(modalImg) modalImg.src = data.avatar
  const convImg = document.querySelector(`.conversation-item[data-room="${data.roomChatId}"] .conv-avatar img`)
  if(convImg) convImg.src = data.avatar
})

// Confirm before removing a member from group
document.querySelectorAll(".remove-member-form").forEach(form => {
  form.addEventListener("submit", (e) => {
    if (!confirm("Bạn có chắc chắn muốn xóa thành viên này khỏi nhóm?")) {
      e.preventDefault()
    }
  })
})

// Notify + redirect when user is removed from group
socket.on("SERVER_GROUP_REMOVED", (data) => {
  showToast({
    title: "Bạn đã bị xóa khỏi nhóm",
    message: data.removedBy ? `${data.removedBy} đã xóa bạn khỏi nhóm "${data.roomTitle}"` : `Bạn đã bị xóa khỏi nhóm "${data.roomTitle}"`
  })
  setTimeout(() => {
    window.location.href = "/"
  }, 1500)
})

// Auto scroll to bottom
const chatMessages = document.querySelector(".chat-messages")
if(chatMessages){
  chatMessages.scrollTop = chatMessages.scrollHeight
}
