var accessToken = typeof accessToken !== 'undefined' ? accessToken : ''
var socket = io({
  auth: { token: accessToken }
})