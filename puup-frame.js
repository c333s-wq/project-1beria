(() => {
  const es = new URLSearchParams(location.search).get('lang') === 'es'
  document.documentElement.lang = es ? 'es' : 'en'
  const closeButton = document.querySelector('button')
  closeButton.textContent = es ? 'Cerrar ×' : 'Close ×'
  closeButton.onclick = () => window.close()
})()
