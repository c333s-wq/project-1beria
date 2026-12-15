// Ranking and Maps tabs.
//  - Top players and the player search: the Combat Online server's ranking
//    (play.puup.si bl_Ranking.php: rank|id|role|country|name|points|flag, 7 a page).
//  - Zombie hunters: notes the Combat Online 1.6 game publishes on public Nostr relays when a
//    logged-in player kills zombies (kind 30078, tag co-zombie-kills, {name, kills}); one per
//    player and browser, the newest kept, added up by name here.
//  - Maps: the server's community maps (bl_GetMapList2.php, 9 a page) or the Combat Online 1.6
//    catalogue (Hugging Face dataset).
const API = 'https://play.puup.si/PHP/Combat5/'
const PACKS = 'https://huggingface.co/datasets/deaddev3/combat-online-packs/resolve/main/'
const ZOMBIE_TAG = 'co-zombie-kills'
const RELAYS = ['wss://relay.nostr.net', 'wss://nos.lol', 'wss://nostr.mom', 'wss://offchain.pub', 'wss://relay.primal.net', 'wss://relay.snort.social']
const $ = selector => document.querySelector(selector)
const spanish = () => document.documentElement.lang === 'es'
const say = (en, es) => spanish() ? es : en

async function post(file, fields) {
  const response = await fetch(API + file, {method: 'POST', body: new URLSearchParams(fields)})
  if (!response.ok) throw Error(response.status)
  return response.text()
}
const rows = text => text.split('/').filter(Boolean).map(row => row.split('|'))
function cell(row, text, className) {
  const td = document.createElement('td')
  td.textContent = text
  if (className) td.className = className
  row.append(td)
}
function status(id, text) { $(id).textContent = text }

// Top players, or the players whose name has the search in it.
const players = {offset: 0, search: '', busy: false, request: 0}
async function ranking(search, offset = 0) {
  const text = await post('bl_Ranking.php', {offset: String(offset), search})
  return rows(text).filter(r => r.length >= 6 && /^\d+$/.test(r[1]) && r[4])
}
const profile = $('#profile')
const savedKey = '1beria.puup.public-player'
let selectedPlayer, profileRequest = 0
function savedPlayer() {
  try {
    const saved = JSON.parse(localStorage.getItem(savedKey))
    if (typeof saved?.name === 'string' && typeof saved.id === 'string') return saved
  } catch {}
}
function pinLabel() {
  $('#pin').textContent = savedPlayer()?.id === selectedPlayer?.[1]
    ? say('Remove saved profile', 'Quitar perfil guardado')
    : say('Save profile here', 'Guardar perfil aquí')
}
function showHunterStats(hunter) {
  $('#hunter-card').hidden = !hunter
  if (!hunter) return
  const kills = hunter.kills.toLocaleString(spanish() ? 'es-ES' : 'en-US')
  status('#hunter-count', '#' + hunter.rank + '  ·  ' + kills + say(' zombie kills', ' zombis eliminados'))
}
function matchingHunter(name) {
  return hunters?.find(h => h.name.trim().toLowerCase() === name.trim().toLowerCase())
}
function renderPlayer(r, message = '', hunter = r && matchingHunter(r[4])) {
  selectedPlayer = r
  showHunterStats(hunter)
  status('#profile-title', r?.[4] || hunter?.name || say('Player profile', 'Perfil de jugador'))
  status('#profile-status', message || say('Public profile', 'Perfil público'))
  const list = $('#profile-stats')
  list.replaceChildren()
  list.hidden = $('#pin').hidden = !r
  if (!r) return
  const values = [
    [say('Rank', 'Puesto'), '#' + r[0]],
    [say('Points', 'Puntos'), r[5]],
    ['ID', r[1]],
    [say('Account', 'Cuenta'), r[2]],
    [say('Country', 'País'), r[3]?.toUpperCase()],
    [say('Flag', 'Bandera'), r[6]?.toUpperCase()]
  ]
  for (const [label, value] of values) {
    const item = document.createElement('div')
    const dt = document.createElement('dt'), dd = document.createElement('dd')
    dt.textContent = label
    dd.textContent = value || '—'
    item.append(dt, dd)
    list.append(item)
  }
  pinLabel()
}
function openProfile(row, hunter) {
  const request = ++profileRequest
  const saved = savedPlayer()
  $('#profile-name').value = ''
  renderPlayer(row, !row ? (saved ? say('Updating…', 'Actualizando…') : say('Find your nickname in the ranking.', 'Busca tu alias en el ranking.')) : '')
  profile.showModal()
  profile.scrollTop = 0
  if (hunter) {
    const name = hunter.name.trim()
    $('#profile-name').value = name
    renderPlayer(null, say('Looking up Puup profile…', 'Buscando perfil en Puup…'), hunter)
    findAlias(name).then(match => {
      if (request !== profileRequest) return
      renderPlayer(match, match ? say('Same nickname on Puup', 'Mismo alias en Puup')
        : say('No unique Puup match found.', 'No se encontró una coincidencia única en Puup.'), hunter)
    }).catch(() => {
      if (request === profileRequest) renderPlayer(null, say('Puup is unavailable.', 'Puup no está disponible.'), hunter)
    })
    return
  }
  if (!row && saved) ranking(saved.name).then(list => {
    if (request !== profileRequest) return
    const result = list.find(r => r[1] === saved.id)
    if (result) renderPlayer(result, say('Saved public profile', 'Perfil público guardado'))
    else renderPlayer(null, say('Search again to update your saved profile.', 'Busca de nuevo para actualizar tu perfil guardado.'))
  }).catch(() => {
    if (request === profileRequest) renderPlayer(null, say('Puup is unavailable.', 'Puup no está disponible.'))
  })
}
async function findAlias(name) {
  const matches = new Map()
  for (let offset = 0; offset < 35; offset += 7) {
    const list = await ranking(name, offset)
    for (const r of list) {
      if (r[4].trim().toLowerCase() === name.toLowerCase()) matches.set(r[1], r)
    }
    if (list.length < 7 || matches.size > 1) break
  }
  if (matches.size === 1) return matches.values().next().value
}
function playerLink(tr, open) {
  const link = document.createElement('button')
  link.textContent = tr.cells[1].textContent
  link.setAttribute('aria-haspopup', 'dialog')
  tr.cells[1].replaceChildren(link)
  tr.onclick = open
}
$('#account').onclick = () => openProfile()
$('#pin').onclick = () => {
  const [, id, , , name] = selectedPlayer
  try {
    const remove = savedPlayer()?.id === id
    if (remove) localStorage.removeItem(savedKey)
    else localStorage.setItem(savedKey, JSON.stringify({id, name}))
    status('#profile-status', remove ? say('Removed from this browser.', 'Eliminado de este navegador.') : say('Saved in this browser.', 'Guardado en este navegador.'))
    pinLabel()
  } catch { status('#profile-status', say('Storage unavailable.', 'Almacenamiento no disponible.')) }
}
$('#profile-close').onclick = () => profile.close()
profile.onclose = () => { profileRequest++ }
$('#profile-find').onsubmit = async event => {
  event.preventDefault()
  const term = $('#profile-name').value.trim()
  if (!term) return
  const request = ++profileRequest
  renderPlayer(null, say('Looking up Puup profile…', 'Buscando perfil en Puup…'))
  try {
    const match = await findAlias(term)
    if (request !== profileRequest) return
    if (match) renderPlayer(match)
    else renderPlayer(null, say('No exact match. Try the ranking.', 'Sin coincidencia exacta. Consulta el ranking.'))
  } catch {
    if (request === profileRequest) renderPlayer(null, say('Puup is unavailable.', 'Puup no está disponible.'))
  }
}
$('#profile-ranking').onclick = () => {
  const term = $('#profile-name').value.trim() || selectedPlayer?.[4] || ''
  profile.close()
  $('#player-name').value = term
  const active = location.hash === '#ranking'
  players.search = term
  if (!active) $('#tab-ranking').click()
  if (started.ranking) loadPlayers(true)
  $('#player-name').focus()
}
async function loadPlayers(reset) {
  if (players.busy && !reset) return
  const request = ++players.request
  players.busy = true
  $('#players-more').hidden = true
  if (reset) { players.offset = 0; $('#players').replaceChildren() }
  status('#players-status', say('Loading…', 'Cargando…'))
  try {
    const list = await ranking(players.search, players.offset)
    if (request !== players.request) return
    for (const r of list) {
      const tr = document.createElement('tr')
      cell(tr, r[0], 'rank'); cell(tr, r[4], 'name'); cell(tr, (r[3] || r[6] || '').toUpperCase(), 'flag'); cell(tr, r[5], 'num')
      playerLink(tr, () => openProfile(r))
      $('#players').append(tr)
    }
    players.offset += list.length
    $('#players-more').hidden = list.length < 7
    status('#players-status', !players.offset ? say('No players found.', 'No se ha encontrado ningún jugador.') : '')
  } catch {
    if (request !== players.request) return
    $('#players-more').hidden = false
    status('#players-status', say('The ranking could not be loaded. Try again later.', 'No se ha podido cargar el ranking. Inténtalo más tarde.'))
  }
  players.busy = false
}
$('#players-more').onclick = () => loadPlayers(false)
$('#player-search').onsubmit = event => {
  event.preventDefault()
  players.search = $('#player-name').value.trim()
  loadPlayers(true)
}

// Zombie hunters, from the relays: each relay's notes, checked, the newest of each player and
// browser, then each name's browsers added up.
let hunters = null
function readRelay(url, seen) {
  return new Promise(resolve => {
    let ws
    const done = () => { try { ws.close() } catch {} resolve() }
    const timer = setTimeout(done, 6000)
    try { ws = new WebSocket(url) } catch { clearTimeout(timer); return resolve() }
    ws.onerror = () => { clearTimeout(timer); resolve() }
    ws.onopen = () => ws.send(JSON.stringify(['REQ', 'zk', {kinds: [30078], '#t': [ZOMBIE_TAG], limit: 5000}]))
    ws.onmessage = message => {
      let data
      try { data = JSON.parse(message.data) } catch { return }
      if (data[0] === 'EOSE') { clearTimeout(timer); done() }
      if (data[0] !== 'EVENT' || !data[2]) return
      const event = data[2], d = event.tags?.find(t => t[0] === 'd')?.[1] || ''
      const key = event.pubkey + '|' + d
      if ((seen.get(key)?.created_at || 0) >= event.created_at) return
      seen.set(key, event)
    }
  })
}
async function loadHunters() {
  status('#zombies-status', say('Loading…', 'Cargando…'))
  const seen = new Map()
  await Promise.all(RELAYS.map(url => readRelay(url, seen)))
  const totals = new Map()
  for (const event of seen.values()) {
    try {
      if (window.nostrCrypto && !window.nostrCrypto.verifyEvent(event)) continue
      const {name, kills} = JSON.parse(event.content)
      const d = event.tags.find(t => t[0] === 'd')?.[1]
      if (typeof name !== 'string' || !name.trim() || name.length > 40 || d !== ZOMBIE_TAG + ':' + name.toLowerCase()) continue
      if (!Number.isSafeInteger(kills) || kills < 1 || kills > 10000000) continue
      const entry = totals.get(name.toLowerCase()) || {name, kills: 0}
      entry.kills += kills
      totals.set(name.toLowerCase(), entry)
    } catch {}
  }
  hunters = [...totals.values()].sort((a, b) => b.kills - a.kills).map((entry, i) => ({...entry, rank: i + 1}))
  if (profile.open && selectedPlayer) showHunterStats(matchingHunter(selectedPlayer[4]))
  showHunters()
}
function showHunters() {
  if (!hunters) return
  const search = $('#zombie-name').value.trim().toLowerCase()
  const list = (search ? hunters.filter(h => h.name.toLowerCase().includes(search)) : hunters).slice(0, 50)
  $('#zombies').replaceChildren(...list.map(h => {
    const tr = document.createElement('tr')
    cell(tr, h.rank, 'rank'); cell(tr, h.name, 'name'); cell(tr, h.kills.toLocaleString(), 'num')
    playerLink(tr, () => openProfile(null, h))
    return tr
  }))
  status('#zombies-status', list.length ? '' : hunters.length ? say('No players found.', 'No se ha encontrado ningún jugador.')
    : say('Nobody has hunted zombies yet. Log in and play a zombie map in Combat Online 1.6!',
      'Aún nadie ha cazado zombis. ¡Inicia sesión y juega un mapa zombi en Combat Online 1.6!'))
}
$('#zombie-search').onsubmit = event => { event.preventDefault(); showHunters() }

// Maps.
const maps = {offset: 0, search: '', source: 'community', busy: false}
let catalogue = null
const MODES = {0: 'TDM', 1: 'DM'}
function mapCard(name, author, mode, image) {
  const card = document.createElement('article')
  const img = document.createElement('img')
  img.loading = 'lazy'; img.alt = ''; img.src = image
  img.onerror = () => { img.removeAttribute('src'); img.classList.add('none') }
  const body = document.createElement('div')
  const title = document.createElement('strong')
  title.textContent = name
  const info = document.createElement('small')
  info.textContent = [mode, author && say('by ', 'de ') + author].filter(Boolean).join(' · ')
  body.append(title, info)
  card.append(img, body)
  return card
}
async function loadMaps(reset) {
  if (maps.busy) return
  maps.busy = true
  if (reset) { maps.offset = 0; $('#map-list').replaceChildren() }
  status('#maps-status', say('Loading…', 'Cargando…'))
  try {
    let cards = [], more = false
    if (maps.source === 'community') {
      const list = rows(await post('bl_GetMapList2.php', {mode: maps.search ? 'Popular' : 'Popular', offset: String(maps.offset), search: maps.search, gameMode: ''}))
        .filter(r => r.length >= 10)
      cards = list.map(r => mapCard(r[1], r[9], MODES[r[3]] || '', API + 'MapPreview/' + encodeURIComponent(r[8]) + '.jpg'))
      maps.offset += list.length
      more = list.length >= 9
    } else {
      if (!catalogue) {
        const response = await fetch(PACKS + 'data/catalog.json')
        if (!response.ok) throw Error(response.status)
        catalogue = (await response.json()).maps
      }
      const search = maps.search.toLowerCase()
      const list = catalogue.filter(m => m[1].toLowerCase().includes(search)).slice(maps.offset, maps.offset + 24)
      cards = list.map(m => {
        const author = String(m[3]).split('|')[9] || ''
        const shard = String(Number(m[0]) % 100).padStart(2, '0')
        return mapCard(m[1], author, m[2], PACKS + 'previews/' + shard + '/csmap-' + m[0] + '.jpg')
      })
      maps.offset += list.length
      more = list.length >= 24
    }
    $('#map-list').append(...cards)
    $('#maps-more').hidden = !more
    status('#maps-status', !maps.offset ? say('No maps found.', 'No se ha encontrado ningún mapa.') : '')
  } catch {
    status('#maps-status', say('The maps could not be loaded. Try again later.', 'No se han podido cargar los mapas. Inténtalo más tarde.'))
  }
  maps.busy = false
}
function mapsNote() {
  $('#maps-note').textContent = maps.source === 'community'
    ? say('Maps made by players on the Combat Online server.', 'Mapas creados por los jugadores en el servidor de Combat Online.')
    : say('More than 22,000 Counter-Strike 1.6 maps you can play in Combat Online 1.6.', 'Más de 22.000 mapas de Counter-Strike 1.6 para jugar en Combat Online 1.6.')
}
$('#maps-more').onclick = () => loadMaps(false)
$('#map-search').onsubmit = event => {
  event.preventDefault()
  maps.search = $('#map-name').value.trim()
  maps.source = $('#map-source').value
  mapsNote()
  loadMaps(true)
}
$('#map-source').onchange = () => $('#map-search').requestSubmit()

// Placeholders follow the language; the lists load the first time their tab opens.
function placeholders() {
  for (const input of document.querySelectorAll('[data-placeholder-es]')) {
    input.dataset.placeholderEn ||= input.placeholder
    input.placeholder = spanish() ? input.dataset.placeholderEs : input.dataset.placeholderEn
  }
}
$('#language').addEventListener('change', () => { placeholders(); mapsNote(); showHunters() })
placeholders()
mapsNote()
let started = {ranking: false, maps: false}
function start() {
  if (location.hash === '#ranking' && !started.ranking) { started.ranking = true; loadPlayers(true); loadHunters() }
  if (location.hash === '#maps' && !started.maps) { started.maps = true; loadMaps(true) }
}
addEventListener('hashchange', start)
addEventListener('popstate', start)
document.querySelectorAll('a[href="#ranking"],a[href="#maps"]').forEach(link => link.addEventListener('click', () => setTimeout(start)))
start()
