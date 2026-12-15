// Optional integration for a cooperating game client. Call only from its
// successful sign-in handler, with the public display name as the sole input.
(() => {
  const project = 'https://c333s-wq.github.io'
  window.announce1beriaProfile = function (displayName) {
    const destination = window.parent === window ? window.opener : window.parent
    if (!destination || destination.closed || typeof displayName !== 'string') return false
    const name = displayName.trim()
    if (!name || name.length > 40 || /[\x00-\x1f]/.test(name)) return false
    destination.postMessage({type: 'puup:public-profile', name}, project)
    return true
  }
})()
