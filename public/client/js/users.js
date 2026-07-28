// Send Friend Request
const listBtnAddFriend = document.querySelectorAll("[btn-add-friend]")
if(listBtnAddFriend.length>0){
  listBtnAddFriend.forEach(button=>{
    button.addEventListener("click",()=>{
      const card = button.closest(".user-card")
      card.classList.add("add")
      button.style.display = "none"
      const cancelBtn = card.querySelector("[btn-cancel-friend]")
      if(cancelBtn) cancelBtn.style.display = "inline-flex"
      const userId = button.getAttribute("btn-add-friend")
      socket.emit("CLIENT_ADD_FRIEND", userId)
    })
  })
}

// Delete Friend Request
const listBtnCancelFriend = document.querySelectorAll("[btn-cancel-friend]")
if(listBtnCancelFriend.length>0){
  listBtnCancelFriend.forEach((button)=>{
    button.addEventListener("click",()=>{
      const card = button.closest(".user-card")
      card.classList.remove("add")
      button.style.display = "none"
      const addBtn = card.querySelector("[btn-add-friend]")
      if(addBtn) addBtn.style.display = "inline-flex"
      const userId = button.getAttribute("btn-cancel-friend")
      socket.emit("CLIENT_CANCEL_FRIEND", userId)
    })
  })
}

// Refuse Friend Request
const listBtnRefuseFriend = document.querySelectorAll("[btn-refuse-friend]")
if(listBtnRefuseFriend.length>0){
  listBtnRefuseFriend.forEach(button=>{
    button.addEventListener("click",()=>{
      const card = button.closest(".user-card")
      card.classList.add("refuse")
      const acceptBtn = card.querySelector("[btn-accept-friend]")
      const refuseBtn = card.querySelector("[btn-refuse-friend]")
      const deletedBtn = card.querySelector("[btn-deleted-friend]")
      if(acceptBtn) acceptBtn.style.display = "none"
      if(refuseBtn) refuseBtn.style.display = "none"
      if(deletedBtn){ deletedBtn.style.display = "inline-flex" }
      const userId = button.getAttribute("btn-refuse-friend")
      socket.emit("CLIENT_REFUSE_FRIEND", userId)
    })
  })
}

// Accept Friend Request
const listBtnAcceptFriend = document.querySelectorAll("[btn-accept-friend]")
if(listBtnAcceptFriend.length>0){
  listBtnAcceptFriend.forEach(button=>{
    button.addEventListener("click",()=>{
      const card = button.closest(".user-card")
      card.classList.add("accepted")
      const acceptBtn = card.querySelector("[btn-accept-friend]")
      const refuseBtn = card.querySelector("[btn-refuse-friend]")
      const acceptedBtn = card.querySelector("[btn-accepted-friend]")
      if(acceptBtn) acceptBtn.style.display = "none"
      if(refuseBtn) refuseBtn.style.display = "none"
      if(acceptedBtn){ acceptedBtn.style.display = "inline-flex" }
      const userId = button.getAttribute("btn-accept-friend")
      socket.emit("CLIENT_ACCEPT_FRIEND", userId)
    })
  })
}

// SERVER_RETURN_LENGTH_ACCEPT_FRIEND
socket.on("SERVER_RETURN_LENGTH_ACCEPT_FRIEND", (data)=>{
  const badgeUsersAccept = document.querySelector("[badge-users-accept]")
  if(!badgeUsersAccept) return
  const userId = badgeUsersAccept.getAttribute("badge-users-accept")
  if(userId == data.idB){
    badgeUsersAccept.innerHTML = data.lengthAcceptFriend
  }
})

// SEVER_RETURN_INFO_ACCEPT_FRIEND
socket.on("SERVER_RETURN_INFO_ACCEPT_FRIEND", (data)=>{
  const dataUsersAccept = document.querySelector("[data-users-accept]")
  if(dataUsersAccept){
    const idB = dataUsersAccept.getAttribute("data-users-accept")
    if(idB == data.idB){
      const newCard = document.createElement("div")
      newCard.classList.add("user-card")
      newCard.setAttribute("user-id", data.infoUserA._id)
      newCard.innerHTML = 
      `
        <div class="user-avatar">
          <img src="${data.infoUserA.avatar || 'https://cdn-icons-png.flaticon.com/512/1077/1077114.png'}" alt="${data.infoUserA.fullName}">
        </div>
        <div class="user-info">
          <div class="user-name">${data.infoUserA.fullName}</div>
          <div class="user-meta">Đã gửi lời mời kết bạn</div>
        </div>
        <div class="user-actions">
          <button class="btn-action btn-success-action" btn-accept-friend="${data.infoUserA._id}">
            <i class="fa-solid fa-check"></i><span> Chấp nhận</span>
          </button>
          <button class="btn-action btn-danger-action" btn-refuse-friend="${data.infoUserA._id}">
            <i class="fa-solid fa-xmark"></i><span> Xóa</span>
          </button>
          <button class="btn-action btn-secondary-action" btn-deleted-friend disabled style="display: none;">Đã xóa</button>
          <button class="btn-action btn-success-action" btn-accepted-friend disabled style="display: none;">Đã chấp nhận</button>
        </div>
      `
      dataUsersAccept.appendChild(newCard)

      const btnRefuseFriend = newCard.querySelector("[btn-refuse-friend]")
      btnRefuseFriend.addEventListener("click",()=>{
        const card = btnRefuseFriend.closest(".user-card")
        card.classList.add("refuse")
        const aBtn = card.querySelector("[btn-accept-friend]")
        const rBtn = card.querySelector("[btn-refuse-friend]")
        const dBtn = card.querySelector("[btn-deleted-friend]")
        if(aBtn) aBtn.style.display = "none"
        if(rBtn) rBtn.style.display = "none"
        if(dBtn) dBtn.style.display = "inline-flex"
        const userId = btnRefuseFriend.getAttribute("btn-refuse-friend")
        socket.emit("CLIENT_REFUSE_FRIEND", userId)
      })

      const btnAcceptFriend = newCard.querySelector("[btn-accept-friend]")
      btnAcceptFriend.addEventListener("click",()=>{
        const card = btnAcceptFriend.closest(".user-card")
        card.classList.add("accepted")
        const aBtn = card.querySelector("[btn-accept-friend]")
        const rBtn = card.querySelector("[btn-refuse-friend]")
        const acBtn = card.querySelector("[btn-accepted-friend]")
        if(aBtn) aBtn.style.display = "none"
        if(rBtn) rBtn.style.display = "none"
        if(acBtn) acBtn.style.display = "inline-flex"
        const userId = btnAcceptFriend.getAttribute("btn-accept-friend")
        socket.emit("CLIENT_ACCEPT_FRIEND", userId)
      })
    }
  }

  const dataUsersNotFriend = document.querySelector("[data-users-not-friend]")
  if(dataUsersNotFriend){
    const idB = dataUsersNotFriend.getAttribute("data-users-not-friend")
    if(idB == data.idB){
      const userCard = dataUsersNotFriend.querySelector(`[user-id="${data.infoUserA._id}"]`)
      if(userCard){
        dataUsersNotFriend.removeChild(userCard)
      }
    }
  }
})

// SERVER_RETURN_USER_ID_CANCEL_FRIEND
socket.on("SERVER_RETURN_USER_ID_CANCEL_FRIEND", (data)=>{
  const dataUsersAccept = document.querySelector("[data-users-accept]")
  if(!dataUsersAccept) return
  const idB = dataUsersAccept.getAttribute("data-users-accept")
  if(idB == data.idB){
    const userCard = dataUsersAccept.querySelector(`[user-id="${data.idA}"]`)
    if(userCard){
      dataUsersAccept.removeChild(userCard)
    }
  }
})

// SERVER_RETURN_USER_ONLINE
socket.on("SERVER_RETURN_USER_ONLINE", (userId)=>{
  const dot = document.querySelector(`.conversation-item[href="/chat/${userId}"] .online-dot`)
  if(dot) dot.classList.add("online")
})

// SERVER_RETURN_USER_OFFLINE
socket.on("SERVER_RETURN_USER_OFFLINE", (userId)=>{
  const dot = document.querySelector(`.conversation-item[href="/chat/${userId}"] .online-dot`)
  if(dot) dot.classList.remove("online")
})

// Unfriend
const buttonsUnfriend = document.querySelectorAll("[button-unfriend]")
if(buttonsUnfriend.length>0){
  buttonsUnfriend.forEach(button=>{
    button.addEventListener("click",()=>{
      const idB = button.getAttribute("button-unfriend")
      socket.emit("CLIENT_UNFRIEND", idB)
    })
  })
}

socket.on("SERVER_RETURN_UNFRIEND", (data)=>{
  const dataUsersUnfriend = document.querySelector("[data-users-unfriend]")
  if(!dataUsersUnfriend) return
  const boxUserA = dataUsersUnfriend.querySelector(`[user-id="${data.idA}"]`)
  if(boxUserA) boxUserA.remove()
  const boxUserB = dataUsersUnfriend.querySelector(`[user-id="${data.idB}"]`)
  if(boxUserB) boxUserB.remove()
})
