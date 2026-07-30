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
