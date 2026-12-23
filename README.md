# Training Hub 0.4

Panel de uso personal para web móvil y escritorio. Funciona con HTML, CSS y JavaScript sin compilación. Usa horario de Madrid y unidades métricas.

## Actualizar desde 0.3.2

1. En el navegador habitual, abre Datos y pulsa Guardar copia JSON. Guarda esa copia en privado. Conserva la clave de lectura por separado.
2. Descomprime el ZIP en una carpeta vacía. Sube los diez archivos de esa carpeta a la raíz del repositorio de GitHub, rama main. Acepta el reemplazo. No incluyas copias privadas, claves, archivos de Salud ni exportaciones.
3. Mantén Pages en main y / (root). No necesitas cambiar el Worker 0.3.1, D1 o Apps Script.
4. Abre la misma dirección de siempre. Recarga si el navegador conserva la interfaz anterior. Comprueba en Perfil que figura 0.4. Se reutilizan IndexedDB training-hub-v1 y las claves hevy y health.
5. Conecta en Perfil con la clave de lectura sin el prefijo Bearer. Si tienes importaciones locales, verifica que se conservan. Puedes pulsar Actualizar para repetir la consulta.
6. Para volver atrás, restaura en GitHub los archivos de la versión anterior y conserva la copia privada. Nunca borres el almacenamiento como primer paso de diagnóstico.

En iPhone abre la web en Safari, pulsa Compartir y Añadir a pantalla de inicio. Abre el icono y conecta desde allí. El almacenamiento puede ser independiente de Safari. El manifiesto y el icono permiten usar la vista independiente. No hay caché offline garantizada.

## Fuentes y privacidad

- El código público no contiene sesiones ni contraseñas. La dirección del Worker es pública y está fijada en datos.js y en la política de conexiones de index.html. La web solo hace peticiones de lectura al Worker configurado. No incluye analítica ni fuentes remotas.
- Perfil acepta copias hub/v2, JSON de sesiones Hevy y open-health-export/v1 sin eliminaciones. El botón Exportar unificado genera una vista para análisis. Usa Guardar copia JSON para restaurar. Importar una copia combina datos por ID y restablece los ajustes que contenga.
- Las sesiones de Salud y Hevy almacenadas en D1 se descargan al conectar y al regresar a la pestaña si no se está editando. La primera consulta desde versiones antiguas puede volver a descargar todo. El contador al sincronizar indica cambios recibidos, no el total disponible. No se suben las importaciones locales.
- El flujo de fuerza externo añade sesiones nuevas y revisadas desde el 21 de diciembre de 2026. No propaga borrados de Hevy ni transmite notas. Strava solo se identifica si la exportación de Salud conserva ese origen. Sin credenciales puedes importar archivos localmente.
- Recordar acceso es opcional. Se guarda la clave de lectura con AES-GCM y una CryptoKey no exportable en la misma base del navegador. Los datos deportivos locales y los JSON de copia están sin cifrar. Un dispositivo desbloqueado o código malicioso del mismo origen puede acceder a la información. No actives esta opción en un equipo compartido. Usa Desconectar y olvidar para retirar el acceso local. Si se expone la clave, rótala en Cloudflare.
- Borrar datos elimina el historial y ajustes locales de este navegador. Las sesiones de la nube se recuperarán al conectar. Los objetivos, el tema, las decisiones sobre duplicados y la clasificación muscular son locales. No hay sincronización de estos ajustes entre dispositivos.

## Criterios de cálculo

- Inicio incluye hoy y los seis días anteriores. Los objetivos semanales empiezan el lunes. La actividad diaria usa solo pasos de fuentes cuyo nombre comienza por iPhone. La media incluye los días con muestras, también el día actual. El gráfico muestra como máximo los siete últimos días del intervalo.
- Se muestran guiones si faltan métricas. Los totales y medias utilizan observaciones disponibles. El ritmo conjunto divide duración registrada entre distancia, solo para sesiones que tienen ambas. La distancia más larga se calcula con las salidas completas. Los mejores tiempos de carrera requieren distancias registradas idénticas repetidas. No se estiman parciales, recorridos ni desnivel.
- Una sesión de Hevy se actualiza por ID y fecha de modificación. Entre fuentes diferentes se proponen sesiones del mismo deporte con inicios a tres minutos como máximo y duración dentro de dos minutos o el 10 %, lo que sea mayor. Solo se unen automáticamente parejas únicas con hasta cinco segundos de diferencia al inicio, diez de duración y origen Hevy en Salud o distancias positivas con diferencia máxima del 1 % entre dos registros de Salud. Perfil permite separar y unir. Hasta resolver las coincidencias dudosas, ambas cuentan. Se prioriza la ficha de Hevy o la de Salud con más métricas y se conserva la otra como detalle de origen.
- La fuerza usa el ID de plantilla o el nombre normalizado si falta. Cada serie cuenta una vez hacia el músculo principal, incluidos calentamientos. Los secundarios se señalan aparte. La clasificación inicial utiliza reglas por nombre. Los ejercicios desconocidos quedan sin clasificar. Corrige el mapa en la ficha del ejercicio. La distribución no mide hipertrofia.
- Evolución ordena las sesiones cronológicamente con un punto por observación disponible. El peso es el máximo registrado, las repeticiones son la suma para la carga seleccionada y el volumen suma kg × repeticiones de las series que tengan ambos datos. Las marcas corresponden al periodo seleccionado. Los gráficos largos se desplazan horizontalmente.

## Archivos

- index.html y style.css definen la interfaz.
- datos.js gestiona almacenamiento, importaciones, conexión y reconciliación.
- fuerza.js contiene las reglas musculares, los mapas y las gráficas de cada ejercicio.
- app.js coordina las vistas, el calendario y los objetivos.
- hub.webmanifest e icon.png configuran el acceso desde la pantalla de inicio.
- barlow.ttf es Barlow Condensed Bold Italic. Su licencia SIL Open Font License está en OFL.txt.

## Comprobar la actualización

Revisa en Perfil el número de sesiones, conecta dos veces y comprueba que no aumente por repetir la consulta. En Deportes entra en Fuerza, selecciona un músculo y abre un ejercicio. Alterna las tres métricas y amplía el periodo si solo hay una sesión. Comprueba el cambio de tema, las vistas de calendario y la edición de un objetivo. Verifica los datos en cada dispositivo antes de retirar una copia.
