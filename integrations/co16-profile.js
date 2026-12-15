// Load as a classic script after bridge.js in the CO1.6 page.
// The game already exposes the public alias used for its zombie leaderboard.
(() => {
  const login = window.parent === window && new URLSearchParams(location.search).get('mode') === 'login'
  if (login) {
    document.title = 'CO 1.6 · Login'
    // Use Unity's own menu without changing inputs, network requests or storage.
    const openLogin = () => {
      if (typeof gameInstance === 'undefined' || !gameInstance?.SendMessage) return
      gameInstance.SendMessage('UI', 'OpenWindow', 'Login')
    }
    const ready = document.getElementById('fullscreen')
    const observer = new MutationObserver(() => {
      if (ready.disabled) return
      observer.disconnect()
      setTimeout(openLogin, 2200)
    })
    observer.observe(ready, {attributes:true, attributeFilter:['disabled']})
  }
  if ((!login && window.parent === window) || location.origin !== 'https://c333s-wq.github.io') return
  let referringPage
  try { referringPage = new URL(document.referrer) } catch { return }
  if (referringPage.origin !== location.origin ||
      !referringPage.pathname.startsWith('/project-1beria/')) return

  if (login && !window.opener) return
  let previous = ''
  if (!login) {
    addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== parent ||
          event.data?.type !== '1beria:leave-game') return
      if (typeof authenticatedUsername !== 'string' || !authenticatedUsername.trim()) return
      if (typeof gameInstance !== 'undefined') gameInstance?.SendMessage('Controller', 'Logout')
    })
  }
  function notifyProfile() {
    if (document.hidden || typeof authenticatedUsername !== 'string') return
    const alias = authenticatedUsername.trim()
    if (!alias) { previous = ''; return }
    if (alias !== previous && window.announce1beriaProfile(alias)) previous = alias
  }
  let poll
  function start() {
    clearInterval(poll)
    if (document.hidden) return
    notifyProfile()
    poll = setInterval(notifyProfile, 1000)
  }
  document.addEventListener('visibilitychange', start)
  window.addEventListener('pagehide', () => clearInterval(poll))
  window.addEventListener('pageshow', start)
  start()
})()
