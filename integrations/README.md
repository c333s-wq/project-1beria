# Aviso de perfil público

Este archivo se integra en el cliente que controla el inicio de sesión. La landing ya escucha el aviso. No cargues el emisor en la landing.

1. Incluye public-profile.js en la página del cliente autorizado.
2. Desde el controlador de inicio de sesión correcto, llama a `window.announce1beriaProfile(aliasPublico)` con el nombre visible. No envíes la respuesta completa, claves ni datos de sesión.
3. Sirve la landing por HTTPS desde https://c333s-wq.github.io/project-1beria/. Si cambia el alojamiento, configura el origen exacto en el emisor.

La landing acepta avisos del juego visible o de una ventana abierta por ella. Configura signInPage en puup-window.js con la URL HTTPS de la página independiente de acceso de play.puup.si. Deja el valor vacío si no existe. No uses la raíz del juego ni una URL que solo procese solicitudes POST. El emisor admite tanto un cliente integrado como una ventana con opener. Una coincidencia de ranking abre el perfil público. El aviso no crea una sesión, no acredita titularidad y no debe permitir operaciones privadas.

## CO1.6 integrado

En el sitio de CO1.6, coloca public-profile.js y co16-profile.js junto a bridge.js. En el index.html de ese sitio, inmediatamente después del script de bridge.js, incluye los siguientes scripts clásicos en orden.

```html
<script src="public-profile.js"></script>
<script src="co16-profile.js"></script>
```

La integración observa el alias público authenticatedUsername de la versión local de CO1.6. Solo funciona al abrir el juego dentro de la landing del mismo origen con la ruta /project-1beria/ como referencia. Si el navegador oculta esa referencia o el cliente cambia el nombre de la variable, el perfil puede seguir buscándose manualmente. El emisor no modifica la sesión ni lee la contraseña. La ventana independiente sigue deshabilitada sin una página de acceso propia.
