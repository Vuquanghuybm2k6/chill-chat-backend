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
