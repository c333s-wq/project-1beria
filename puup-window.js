(() => {
  const popupPage = new URL('puup.html', location.href)
  let popup, monitor
  const feedback = text => {
    for (const id of ['puup-status', 'puup-profile-status']) {
      const el = document.getElementById(id)
      el.hidden = !text
      el.textContent = text
    }
  }
  function launch() {
    if (popup && !popup.closed) { popup.focus(); return }
    const lang = document.documentElement.lang
    popupPage.searchParams.set('lang', lang)
    const width = Math.min(960, screen.availWidth)
    const height = Math.min(640, screen.availHeight)
    popup = window.open(popupPage.href, '_blank', 'popup,width=' + width + ',height=' + height)
    if (!popup) {
      feedback(say('Allow pop-ups to open Puup.', 'Permite las ventanas emergentes para abrir Puup.'))
      return
    }
    feedback(say('In Puup, select LOGIN below PLAY NOW.', 'En Puup, pulsa LOGIN debajo de PLAY NOW.'))
    clearInterval(monitor)
    monitor = setInterval(() => {
      if (popup.closed) {
        clearInterval(monitor)
        feedback('')
        popup = null
      }
    }, 500)
  }
  document.querySelectorAll('[data-puup]').forEach(button => button.onclick = launch)

  // Only a cooperating Puup frame may announce a public nickname.
  // A message is never a credential or permission to access private data.
  addEventListener('message', async event => {
    if (!popup || popup.closed || location.origin === 'null' ||
        event.origin !== location.origin || event.source !== popup) return
    const data = event.data
    if (data?.type !== 'puup:public-profile' || typeof data.name !== 'string') return
    const name = data.name.trim()
    if (!name || name.length > 40 || /[\x00-\x1f]/.test(name)) return
    const sender = popup
    try {
      const match = await findAlias(name)
      if (sender !== popup || sender.closed) return
      if (match) {
        if (profile.open) renderPlayer(match)
        else openProfile(match)
      } else feedback(say('No exact public profile found.', 'No se encontró el perfil público exacto.'))
    } catch { feedback(say('Ranking unavailable.', 'Ranking no disponible.')) }
  })
})()
