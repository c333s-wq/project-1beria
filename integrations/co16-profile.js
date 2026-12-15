// Load as a classic script after bridge.js in the CO1.6 page.
// The game already exposes the public alias used for its zombie leaderboard.
(() => {
  if (window.parent === window || location.origin !== 'https://c333s-wq.github.io') return
  let referringPage
  try { referringPage = new URL(document.referrer) } catch { return }
  if (referringPage.origin !== location.origin ||
      !referringPage.pathname.startsWith('/project-1beria/')) return

  let previous = ''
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
