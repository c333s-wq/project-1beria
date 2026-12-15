# Aviso de perfil público

Este archivo se integra en el cliente que controla el inicio de sesión. La landing ya escucha el aviso. No cargues el emisor en la landing.

1. Incluye public-profile.js en la página del cliente autorizado.
2. Desde el controlador de inicio de sesión correcto, llama a `window.announce1beriaProfile(aliasPublico)` con el nombre visible. No envíes la respuesta completa, claves ni datos de sesión.
3. Sirve la landing por HTTPS desde https://c333s-wq.github.io/project-1beria/. Si cambia el alojamiento, configura el origen exacto en el emisor.

La landing acepta avisos del juego visible o de su propia ventana de CO1.6. Una coincidencia de ranking abre el perfil público. El aviso no crea una sesión en la landing, no acredita titularidad y no debe permitir operaciones privadas.

## CO1.6 integrado

En el sitio de CO1.6, coloca public-profile.js y co16-profile.js junto a bridge.js. En el index.html de ese sitio, inmediatamente después del script de bridge.js, incluye los siguientes scripts clásicos en orden.

```html
<script src="public-profile.js"></script>
<script src="co16-profile.js?v=2"></script>
```

Publica primero co1.6 y después project-1beria. En https://c333s-wq.github.io/project-1beria/ el botón abre https://c333s-wq.github.io/co1.6/?mode=login. El cliente carga Unity y llama al menú original de acceso. La ruta normal no cambia. Si ya hay una cuenta activa en el CO1.6 incrustado, el botón pide cerrar la sesión de esa instancia mediante la acción Logout del juego. No se eliminan cookies del navegador.

La integración observa el alias público authenticatedUsername. Requiere la ruta /project-1beria/ del mismo origen como referencia y una ventana que conserve opener o parent. El botón no se activa en file://. Si el navegador oculta la referencia o el juego cambia el nombre de la variable, el perfil puede seguir buscándose manualmente. El emisor no lee la contraseña. La pantalla nativa conserva las opciones de invitado y registro.

Prueba posterior a la publicación con una cuenta propia. Verifica que el acceso habitual del juego sigue funcionando, que el popup muestra LOGIN y que el perfil coincide con el alias tras iniciar sesión. Repite desde el perfil con una sesión de juego activa para comprobar el cierre en esa instancia.
