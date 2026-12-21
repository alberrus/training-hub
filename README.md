# Training Hub · 0.1
Primera versión de fuerza. Sin instalación, servidor de datos ni bibliotecas externas. Abre index.html en un navegador moderno o usa GitHub Pages.

## Publicación desde Windows
1. Crea una cuenta en https://github.com/signup y verifica tu correo.
2. En https://github.com/new crea un repositorio público llamado training-hub. Descomprime el ZIP en una carpeta vacía. Sube exclusivamente index.html, app.js, style.css y README.md con Upload files. Confirma los cambios en main.
3. En Settings → Pages elige Deploy from a branch, main, /(root) y Save. Abre la dirección que indique GitHub. Para actualizar sustituye solo los archivos de código y conserva la dirección.
4. En Safari usa Compartir → Añadir a pantalla de inicio. Abre el icono antes de importar. En Datos selecciona tu copia privada JSON desde Archivos. No publiques nunca el HTML privado ni el JSON. Comprueba el número de sesiones y selecciona Todo el historial.

## Datos
La interfaz acepta una sesión JSON de Hevy, una lista o un objeto con workouts. Cada sesión necesita id, title, start_time y end_time ISO con zona, y exercises con title y sets. Las series pueden incluir reps, weight_kg, type, duration_seconds, distance_meters y rpe. El identificador de plantilla distingue variantes. Se conserva el registro original. Un ID repetido solo se sustituye si updated_at es posterior. No hay deduplicación entre plataformas todavía.
Los cálculos usan Europe/Madrid, lunes como inicio semanal y tiempo transcurrido. El volumen suma kilos por repeticiones cuando se conocen ambos, sin duplicar mancuernas ni sumar peso corporal. Los máximos se limitan al periodo importado.
Guarda copias desde Datos antes de borrar, cambiar de dispositivo o de navegador. IndexedDB es local y puede perderse. Otros sitios bajo el mismo origen de GitHub Pages podrían acceder al almacenamiento. Usa una cuenta dedicada si alojas código de terceros. Los archivos exportados son privados y sin cifrar.
Esta versión no se conecta a APIs, no importa CSV/XML ni sincroniza entre dispositivos. No incluye aún soporte sin conexión garantizado. Para comprobarla importa dos veces la misma copia y verifica que el segundo intento no añade sesiones.
