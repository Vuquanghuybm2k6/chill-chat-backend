// Notifications
let unreadCount = 0
const originalTitle = document.title

function updateTitle(count) {
  unreadCount = count
  document.title = count > 0 ? `(${count}) ${originalTitle}` : originalTitle
}

function playNotificationSound() {
  try {
    const audio = new Audio("/client/sound/notification.mp3")
    audio.volume = 0.4
    audio.play().catch(() => {})
  } catch (e) { /* fallback */ }
}

function showToast({ title, message, avatar, link }) {
  const container = document.getElementById("toast-container") || (() => {
    const c = document.createElement("div")
    c.id = "toast-container"
    document.body.appendChild(c)
    return c
  })()
  const toast = document.createElement("div")
  toast.className = "toast-item"
  const avatarHtml = avatar
    ? `<img src="${avatar}" alt="" onerror="this.style.display='none'">`
    : `<div class="toast-avatar-placeholder"><i class="fa-solid fa-bell"></i></div>`
  toast.innerHTML = `
    <div class="toast-avatar">${avatarHtml}</div>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    </div>
    <button class="toast-close"><i class="fa-solid fa-xmark"></i></button>
  `
  if (link) {
    toast.style.cursor = "pointer"
    toast.addEventListener("click", (e) => {
      if (e.target.closest(".toast-close")) return
      window.location.href = link
    })
  }
  toast.querySelector(".toast-close").addEventListener("click", (e) => {
    e.stopPropagation()
    toast.remove()
  })
  container.appendChild(toast)
  requestAnimationFrame(() => toast.classList.add("show"))
  setTimeout(() => {
    toast.classList.remove("show")
    setTimeout(() => toast.remove(), 300)
  }, 4000)
  playNotificationSound()
  updateTitle(unreadCount + 1)
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) updateTitle(0)
})

// Đưa đoạn hội thoại lên đầu danh sách tin nhắn (realtime, không cần load lại trang)
function moveConversationToTop(data) {
  const panel = document.getElementById("panel-messages")
  if (!panel) return

  const roomChatId = data.roomChatId || data.room_chat_id
  if (!roomChatId) return

  const isGroup = data.isGroup || (data.roomTitle && data.roomTitle.trim().length > 0)

  let preview = data.preview || ""
  if (!preview) {
    if (data.content) preview = data.content
    else if (data.images && data.images.length > 0) preview = "[Hình ảnh]"
    else if (data.recalled) preview = "Đã thu hồi tin nhắn"
    if (isGroup && preview && (data.fromName || data.fullName)) {
      preview = `${data.fromName || data.fullName}: ${preview}`
    }
  }

  let item = panel.querySelector(`.conversation-item[data-room="${roomChatId}"]`)
  if (!item) {
    const fullName = isGroup
      ? (data.roomTitle || data.fullName || data.fromName || "Chat")
      : (data.fullName || data.fromName || "Chat")
    const avatar = isGroup
      ? "https://cdn-icons-png.flaticon.com/512/2353/2353549.png"
      : (data.avatar || "https://cdn-icons-png.flaticon.com/512/1077/1077114.png")
    item = document.createElement("a")
    item.className = "conversation-item"
    item.href = `/chat/${roomChatId}`
    item.setAttribute("data-room", roomChatId)
    if (data.userId) item.setAttribute("data-user-id", data.userId)
    const isFriend = data.isFriend != null ? data.isFriend : !isGroup
    item.setAttribute("data-friend", isFriend ? "true" : "false")
    item.innerHTML = `
      <div class="conv-avatar">
        <img src="${avatar}" alt="${fullName}">
      </div>
      <div class="conv-info">
        <div class="conv-name">${fullName}</div>
        <div class="conv-preview">${preview || "..."}</div>
      </div>
    `
  } else {
    const previewEl = item.querySelector(".conv-preview")
    if (previewEl && preview) previewEl.textContent = preview
  }

  item.remove()
  const firstItem = panel.querySelector(".conversation-item")
  if (firstItem) {
    panel.insertBefore(item, firstItem)
  } else {
    panel.appendChild(item)
  }

  const count = panel.querySelectorAll(".conversation-item").length
  const header = panel.querySelector(".section-header span")
  if (header) header.textContent = `Tin nhắn (${count})`
  const empty = panel.querySelector(".sidebar-empty")
  if (empty && count > 0) empty.style.display = "none"
}
window.moveConversationToTop = moveConversationToTop

// Socket notification listeners
if (typeof socket !== "undefined") {
  socket.on("SERVER_MESSAGE_NOTIFICATION", (data) => {
    const currentRoom = window.location.pathname.match(/^\/chat\/(.+)$/)
    if (currentRoom && currentRoom[1] === data.roomChatId) return
    moveConversationToTop(data)
    showToast({
      title: data.fromName,
      message: data.content,
      avatar: data.avatar,
      link: `/chat/${data.roomChatId}`
    })
  })

  socket.on("SERVER_GROUP_AVATAR_NOTIFICATION", (data) => {
    moveConversationToTop(data)
    showToast({
      title: data.fromName,
      message: data.content,
      avatar: data.avatar,
      link: `/chat/${data.roomChatId}`
    })
  })

  socket.on("SERVER_GROUP_ADD_MEMBER_NOTIFICATION", (data) => {
    moveConversationToTop(data)
    showToast({
      title: data.fromName,
      message: data.content,
      avatar: data.avatar,
      link: `/chat/${data.roomChatId}`
    })
  })

  socket.on("SERVER_GROUP_REMOVE_MEMBER_NOTIFICATION", (data) => {
    moveConversationToTop(data)
    showToast({
      title: data.fromName,
      message: data.content,
      avatar: data.avatar,
      link: `/chat/${data.roomChatId}`
    })
  })

  socket.on("SERVER_GROUP_PROMOTE_ADMIN_NOTIFICATION", (data) => {
    moveConversationToTop(data)
    showToast({
      title: data.fromName,
      message: data.content,
      avatar: data.avatar,
      link: `/chat/${data.roomChatId}`
    })
  })

  socket.on("SERVER_FRIEND_REQUEST_NOTIFICATION", (data) => {
    const msg = data.type === "accepted" ? "Đã chấp nhận lời mời kết bạn" : "Đã gửi lời mời kết bạn"
    showToast({
      title: data.fromName,
      message: msg,
      avatar: data.avatar
    })
  })
}
// Alert auto-hide
const showAlert = document.querySelector("[show-alert]")
if(showAlert){
  const time = parseInt(showAlert.getAttribute("data-time"))
  const closeAlert = showAlert.querySelector("[close-alert]")
  setTimeout(()=>{
    showAlert.classList.add("alert-hidden")
  },time)
  if(closeAlert){
    closeAlert.addEventListener("click",()=>{
      showAlert.classList.add("alert-hidden")
    })
  }
}

// Sidebar tab switching
const sidebarTabs = document.querySelectorAll(".sidebar-tab")
const sidebarPanels = {
  messages: document.getElementById("panel-messages"),
  contacts: document.getElementById("panel-contacts")
}

function activateTab(tabName){
  sidebarTabs.forEach(t => t.classList.remove("active"))
  Object.keys(sidebarPanels).forEach(key => {
    if(sidebarPanels[key]){
      sidebarPanels[key].classList.remove("active")
    }
  })
  const tab = document.querySelector(`.sidebar-tab[data-tab="${tabName}"]`)
  if(tab){
    tab.classList.add("active")
  }
  if(sidebarPanels[tabName]){
    sidebarPanels[tabName].classList.add("active")
  }
}

if(sidebarTabs.length > 0){
  sidebarTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const tabName = tab.getAttribute("data-tab")
      activateTab(tabName)
    })
  })
}

// Auto-activate correct tab based on URL
const currentPath = window.location.pathname
const contactPages = ["/users/friends", "/users/not-friend", "/users/accept", "/users/request"]
if(contactPages.includes(currentPath)){
  activateTab("contacts")
}

// Active conversation highlighting
const match = currentPath.match(/^\/chat\/(.+)$/)
if(match){
  const roomChatId = match[1]
  const activeItem = document.querySelector(`.conversation-item[data-room="${roomChatId}"]`)
  if(activeItem){
    activeItem.classList.add("active")
  }
}

// Search filter
const searchInput = document.getElementById("sidebar-search-input")

function filterItems(query) {
  const q = query.toLowerCase().trim()

  // Filter sidebar conversations (Tin nhắn tab)
  document.querySelectorAll(".conversation-item").forEach(item => {
    const name = item.querySelector(".conv-name")?.textContent?.toLowerCase() || ""
    item.style.display = (!q || name.includes(q)) ? "" : "none"
  })

  // Show/hide section headers based on visible children
  document.querySelectorAll(".section-header").forEach(header => {
    const panel = header.closest(".sidebar-panel") || header.parentElement
    const visibleItems = header.nextElementSibling
      ? header.nextElementSibling.matches(".conversation-item")
        ? 1 : 0
      : 0
    // Simple approach: check all conversation items in the same panel
    const panelItems = panel.querySelectorAll(".conversation-item")
    const hasVisible = Array.from(panelItems).some(el => el.style.display !== "none")
    header.style.display = (!q || hasVisible) ? "" : "none"
  })

  // Hide empty state if search is active
  document.querySelectorAll(".sidebar-empty").forEach(el => {
    if (q) {
      el.style.display = "none"
    } else {
      el.style.display = ""
    }
  })

  // Filter user list on contact pages (bạn bè, khám phá, lời mời, đã gửi)
  document.querySelectorAll(".user-list .user-card").forEach(card => {
    const name = card.querySelector(".user-name")?.textContent?.toLowerCase() || ""
    card.style.display = (!q || name.includes(q)) ? "" : "none"
  })
}

if (searchInput) {
  searchInput.addEventListener("input", () => {
    filterItems(searchInput.value)
  })
}
// Mobile responsive: show content, hide sidebar on content pages
function setupMobileView(){
  const sidebar = document.querySelector(".sidebar")
  const appContent = document.querySelector(".app-content")
  if(!sidebar || !appContent) return

  if(window.innerWidth < 768){
    const contentPages = ["/users/friends", "/users/not-friend", "/users/accept", "/users/request", "/user/info", "/user/edit"]
    const isContentPage = contentPages.includes(currentPath) || currentPath.startsWith("/rooms-chat")
    const isChatPage = currentPath.match(/^\/chat\/(.+)$/)

    if(isChatPage || isContentPage){
      sidebar.classList.add("hide")
      appContent.classList.add("show")
    }
  } else {
    sidebar.classList.remove("hide")
    appContent.classList.remove("show")
  }
}

setupMobileView()

window.addEventListener("resize", function(){
  setupMobileView()
})
