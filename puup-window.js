(() => {
  const page = $('#perfil')
  const popupPage = new URL('https://c333s-wq.github.io/co1.6/?mode=login')
  const enabled = location.origin === popupPage.origin && location.pathname.startsWith('/project-1beria/')
  // The alias is a public display preference, never authentication for a private API.
  const key = 'project-1beria.active-alias.v1'
  const valid = name => typeof name === 'string' && name.trim() && name.length <= 40 && !/[\x00-\x1f]/.test(name)
  let popup, monitor, version = 0, player, zombie, state, zombieState
  const notice = message => {
    $('#account-notice').hidden = !message
    $('#account-notice').textContent = message
  }
  function remember(name, save = true) {
    if (!valid(name)) name = ''
    page.dataset.player = name.trim()
    $('#project-fallback').hidden = enabled && !name
    $('[data-puup]').hidden = !enabled || !!name
    if (save) {
      try {
        if (name) localStorage.setItem(key, name.trim())
        else {
          localStorage.removeItem(key)
          localStorage.removeItem('1beria.puup.public-player')
        }
      } catch {
        notice(say('Browser storage is disabled.', 'El navegador no permite guardar el perfil.'))
      }
    }
  }
  function render() {
    const name = page.dataset.player
    const format = value => value == null || value === '' ? '—' :
      Number.isFinite(Number(value)) ? Number(value).toLocaleString(spanish() ? 'es-ES' : 'en-US') : value
    const r = player || []
    status('#account-name', name)
    status('#account-meta', 'PROJECT 1BERIA · ' + say('Public stats', 'Estadísticas públicas'))
    status('#total-points', format(r[5]))
    status('#total-rank', r[0] ? '#' + r[0] : '—')
    status('#account-id', r[1] || '—')
    status('#account-role', r[2] === 'Registered' ? say('Registered', 'Registrada') : r[2] || '—')
    status('#account-country', r[3]?.toUpperCase() || '—')
    status('#account-flag', r[6]?.toUpperCase() || '—')
    status('#total-kills', format(zombie?.kills))
    status('#total-hunter', zombie ? '#' + zombie.rank : '—')
    const loading = say('Updating…', 'Actualizando…')
    status('#account-result', state === 'pending' ? loading : state === 'failed'
      ? say('Ranking unavailable.', 'Ranking no disponible.')
      : player ? '' : say('No unique public record for this nickname.', 'No hay un registro público único con este alias.'))
    status('#hunter-result', zombieState === 'pending' ? loading : zombieState === 'failed'
      ? say('Zombie ranking unavailable.', 'Ranking zombi no disponible.')
      : zombie ? say('Zombie kills published under this nickname in the community ranking.', 'Bajas de zombis publicadas con este alias en el ranking de la comunidad.')
      : say('No zombie results found for this nickname.', 'No se encontraron bajas de zombis para este alias.'))
    $('#refresh-account').disabled = state === 'pending' || zombieState === 'pending'
  }
  function refresh() {
    const name = page.dataset.player
    if (!name) return
    const request = ++version
    state = zombieState = 'pending'
    player = zombie = null
    render()
    findAlias(name).then(row => {
      if (request !== version) return
      player = row
      state = 'done'
      render()
    }).catch(() => {
      if (request === version) { state = 'failed'; render() }
    })
    loadHunters().then(() => {
      if (request !== version) return
      zombie = matchingHunter(name)
      zombieState = hunters?.length ? 'done' : 'failed'
      render()
    }).catch(() => {
      if (request === version) { zombieState = 'failed'; render() }
    })
  }
  function showAccount() {
    if (profile.open) profile.close()
    if (location.hash !== '#perfil') history.pushState(null, '', '#perfil')
    showTab()
    refresh()
    $('#account-name').focus({preventScroll:true})
  }
  function closePopup() {
    clearInterval(monitor)
    if (popup && !popup.closed) popup.close()
    popup = null
    notice('')
  }
  function launch() {
    if (popup && !popup.closed) { popup.focus(); return }
    if (!enabled) {
      notice(say('Open the published 1beria site to sign in.', 'Abre la web publicada de 1beria para iniciar sesión.'))
      return
    }
    const width = Math.min(900, screen.availWidth)
    const height = Math.min(580, screen.availHeight)
    popup = window.open(popupPage.href, '_blank', 'popup,width=' + width + ',height=' + height)
    if (!popup) {
      notice(say('Allow pop-ups to sign in.', 'Permite las ventanas emergentes para iniciar sesión.'))
      return
    }
    const game = $('#combat-online-16:not([hidden]) iframe[src]')
    if (game && game.src === game.dataset.src) {
      game.contentWindow.postMessage({type:'1beria:leave-game'}, popupPage.origin)
    }
    notice(say('Continue in CO 1.6.', 'Continúa en CO 1.6.'))
    clearInterval(monitor)
    monitor = setInterval(() => { if (popup?.closed) closePopup() }, 500)
  }
  $('#account').onclick = () => page.dataset.player ? showAccount() : launch()
  $('[data-puup]').onclick = launch
  $('#refresh-account').onclick = refresh
  $('#forget-account').onclick = () => {
    closePopup()
    remember('')
    clearAccount()
  }
  function clearAccount() {
    version++
    player = zombie = null
    state = zombieState = ''
    render()
    if (location.hash === '#perfil') {
      history.replaceState(null, '', '#inicio')
      showTab()
    }
  }
  $('#account-ranking').onclick = () => {
    const name = page.dataset.player
    $('#player-name').value = $('#zombie-name').value = players.search = name
    $('#tab-ranking').click()
    if (started.ranking) loadPlayers(true)
    showHunters()
  }
  $('#language').addEventListener('change', () => { if (page.dataset.player) render() })
  addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return
    remember(event.newValue, false)
    if (!page.dataset.player) clearAccount()
    else if (!page.hidden) refresh()
  })
  addEventListener('hashchange', () => { if (!page.hidden) refresh() })
  addEventListener('message', event => {
    if (!enabled || !event.source || event.origin !== popupPage.origin) return
    const fromPopup = popup && !popup.closed && event.source === popup
    const frame = $('#combat-online-16:not([hidden]) iframe[src]')
    const fromGame = frame && frame.contentWindow === event.source && frame.src === frame.dataset.src
    if (!fromPopup && (!fromGame || (popup && !popup.closed))) return
    const data = event.data
    if (data?.type !== 'puup:public-profile' || !valid(data.name)) return
    if (fromPopup) closePopup()
    remember(data.name)
    // Let an active match continue until the player chooses Profile.
    if (fromPopup) showAccount()
  })
  let stored
  try { stored = localStorage.getItem(key) } catch {}
  remember(stored, false)
  if (location.hash === '#perfil' && page.dataset.player) showAccount()
})()
