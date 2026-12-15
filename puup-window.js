(() => {
  // Configure the provider's standalone sign-in page, never the game or a POST endpoint.
  const signInPage = ''
  const popupPage = signInPage ? new URL(signInPage) : null
  const enabled = popupPage?.origin === 'https://play.puup.si' && popupPage.pathname !== '/'
  let popup, monitor, lookup = 0
  const feedback = text => {
    for (const id of ['puup-status', 'puup-profile-status', 'co16-profile-status']) {
      const el = document.getElementById(id)
      el.hidden = !text
      el.textContent = text
    }
  }
  function launch() {
    if (popup && !popup.closed) { popup.focus(); return }
    if (!enabled) return
    const width = Math.min(460, screen.availWidth)
    const height = Math.min(560, screen.availHeight)
    popup = window.open(popupPage.href, '_blank', 'popup,width=' + width + ',height=' + height)
    if (!popup) {
      feedback(say('Allow pop-ups to open Puup.', 'Permite las ventanas emergentes para abrir Puup.'))
      return
    }
    feedback(say('Continue in Puup.', 'Continúa en Puup.'))
    clearInterval(monitor)
    monitor = setInterval(() => {
      if (popup.closed) {
        clearInterval(monitor)
        feedback('')
        popup = null
      }
    }, 500)
  }
  document.querySelectorAll('[data-puup]').forEach(button => {
    button.hidden = !enabled || location.origin === 'null'
    button.onclick = launch
  })

  // Only the active popup or the visible embedded game may announce a nickname.
  // A message is never a credential or permission to access private data.
  addEventListener('message', async event => {
    if (!event.source || location.origin === 'null') return
    const fromPopup = popup && !popup.closed && event.origin === popupPage.origin && event.source === popup
    const frame = document.querySelector('.game:not([hidden]) iframe')
    const fromGame = frame && frame.contentWindow === event.source &&
      frame.hasAttribute('src') && frame.src === frame.dataset.src &&
      ['https://play.puup.si/', 'https://c333s-wq.github.io/co1.6/'].includes(frame.src) &&
      event.origin === new URL(frame.src).origin
    if (!fromPopup && !fromGame) return
    const data = event.data
    if (data?.type !== 'puup:public-profile' || typeof data.name !== 'string') return
    const name = data.name.trim()
    if (!name || name.length > 40 || /[\x00-\x1f]/.test(name)) return
    const sender = event.source
    const request = ++lookup
    feedback(say('Looking up public profile…', 'Buscando perfil público…'))
    const current = () => request === lookup && (fromPopup
      ? sender === popup && !sender.closed
      : frame.contentWindow === sender && !frame.closest('.game').hidden)
    try {
      const match = await findAlias(name)
      if (!current()) return
      if (match) {
        if (profile.open) { profileRequest++; renderPlayer(match) }
        else openProfile(match)
        feedback('')
        if (fromPopup) sender.close()
      } else feedback(name + ' · ' + say('No exact public profile found.', 'No se encontró el perfil público exacto.'))
    } catch { if (current()) feedback(name + ' · ' + say('Ranking unavailable.', 'Ranking no disponible.')) }
  })
})()
