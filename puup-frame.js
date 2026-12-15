(() => {
  const es = new URLSearchParams(location.search).get('lang') === 'es'
  document.documentElement.lang = es ? 'es' : 'en'
  const closeButton = document.querySelector('button')
  closeButton.textContent = es ? 'Cerrar ×' : 'Close ×'
  closeButton.onclick = () => window.close()
  const frame = document.getElementById('puup-frame')
  // Forward only the public display name, never raw messages, cookies or tokens.
  addEventListener('message', event => {
    if (!opener || location.origin === 'null' || event.origin !== 'https://play.puup.si' ||
        event.source !== frame.contentWindow || event.data?.type !== 'puup:public-profile') return
    const name = event.data.name
    if (typeof name === 'string' && name.length <= 40) {
      opener.postMessage({type:'puup:public-profile',name}, location.origin)
    }
  })
  frame.src = 'https://play.puup.si/'
})()
