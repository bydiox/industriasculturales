# Estudiar sin conexión

En la portada, la tarjeta **Estudiar sin conexión** prepara automáticamente la
descarga cuando hay cobertura (salvo que el navegador indique ahorro de datos).
Está contraída por defecto: toca su cabecera para ver detalles y controles.
La × la oculta solo hasta recargar; no cancela la descarga ni borra el progreso.
También puedes pulsar **Descargar para el viaje**, **Reintentar descarga** o
**Comprobar descarga**. La comprobación verifica el contenido y repone lo que
falte, sin repetir las descargas válidas.
Al abrir se comprueba que estén todos los archivos. Al descargar o pulsar
**Comprobar descarga** se verifican también los tamaños y las huellas SHA-256;
el detalle muestra el recuento verificado y la hora. Esta comprobación no
sustituye la prueba real en modo avión en el móvil que se va a utilizar.

Antes de salir, espera a **Disponible sin conexión**. Se descargan el banco
completo de preguntas, las explicaciones, la legislación, las fichas y las
lecturas de Historia, incluidos los recursos gráficos locales. Los PDF
originales y los enlaces a otras webs requieren conexión. Usa el mismo
navegador y no una pestaña privada.

Los tests se montan en el móvil. Al repetir Historia se evitan, cuando hay
banco suficiente, las preguntas del intento anterior y se priorizan las menos
vistas. Si el banco es pequeño habrá preguntas de refuerzo repetidas; no se
generan preguntas nuevas sobre la marcha.

Después de tres suspensos de un tema o un final puedes **Dejar pendiente y
seguir**. El test queda pendiente de repaso, no aprobado. Puedes volver y
superarlo más adelante; no se alteran tus aprobados anteriores.

Cada respuesta y la posición del test quedan guardadas en el dispositivo.
Cuando recuperas conexión, la app vuelve a intentar la copia de seguridad en
la nube. Una copia remota antigua no sustituye avances locales pendientes.
Una actualización de la descarga tampoco borra el progreso ni se aplica
automáticamente en mitad de un test.

Cerrar una pestaña o reiniciar el móvil no borra la descarga por sí mismo.
El navegador puede eliminarla por sus políticas de almacenamiento, y borrar
los datos del sitio elimina también el progreso aún no sincronizado. El botón
manual solicita almacenamiento persistente cuando el navegador lo admite,
pero no se puede prometer conservación indefinida. Para comprobar tu dispositivo,
activa modo avión y prueba a cerrar y reabrir M3 antes del viaje.

## Mantenimiento técnico

- `npm run offline:build`: genera `offline-manifest.js` con revisión, tamaños y
  SHA-256 de los recursos públicos. Debe ejecutarse después de cambiar material.
- `npm run version:bump` también regenera el manifiesto.
- `npm run check` comprueba que el manifiesto coincide con los archivos.
- `npm run offline:test`: pruebas sin red real de descarga, progreso y aplazado.
- `npm run offline:test:browser`: prueba de navegador con Auth/nube simulados,
  cierre/reapertura en modo avión, tres reintentos y reconexión. Requiere Playwright
  y Chrome disponibles; `M3_PLAYWRIGHT_MODULE` admite la ruta de su módulo.

El service worker solo sirve material estático público del mismo sitio. No
intercepta ni almacena las peticiones de Auth o de la base de datos. El acceso
local recuerda únicamente la identidad previamente verificada, no contiene
tokens adicionales ni concede permisos sobre la API. Salir explícitamente
elimina ese acceso recordado. Las actualizaciones nuevas se preparan por
separado y se activan desde la tarjeta de portada.
