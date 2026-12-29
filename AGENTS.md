# AGENTS.md — Detective SQL: El Jaguar de Jade

Reglas obligatorias del proyecto. Todo agente o colaborador debe respetarlas sin excepción.

## Reglas de trabajo
1. Trabajar por hitos (Hitos 1 a 8). Al terminar cada hito: ejecutar pruebas, probar en el navegador, mostrar capturas al usuario y hacer un commit.
2. **NO inventar ni cambiar los datos (`src/db/seed.sql`), niveles ni soluciones de referencia** de la especificación. Si se detecta un error, avisar al usuario antes de cambiar nada.
3. Nunca escribir tokens, claves ni credenciales en el código ni en el repositorio.

## Stack
- Vite + TypeScript + Three.js (sin React). Interfaz en HTML/CSS sobre el canvas.
- Editor: CodeMirror 6 con resaltado MySQL. Ejecutar con botón o `Ctrl/Cmd+Enter`.
- Base de datos: `sql.js` (SQLite en WebAssembly) en el navegador. Sin backend. El `.wasm` se sirve desde el propio proyecto (`public/sql-wasm.wasm`).
- Pruebas: Vitest. Progreso en `localStorage`.

## Capa de compatibilidad MySQL (`src/db/mysql.ts`)
- `SHOW TABLES;` y `DESCRIBE tabla;` (y `DESC tabla;`) deben funcionar (traducidos).
- Registrar funciones MySQL: `CONCAT`, `IF`, `YEAR`, `MONTH`, `DAY`, `HOUR`, `DATEDIFF`, `NOW`, `CHAR_LENGTH`.
- Las columnas de texto usan `COLLATE NOCASE` para comparar sin distinguir mayúsculas como MySQL.
- `/` entre enteros debe devolver decimales como en MySQL (reescritura léxica `* 1.0 /` fuera de cadenas, identificadores y comentarios).
- Rechazar con mensaje claro la sintaxis exclusiva de SQLite (`PRAGMA`, `ATTACH`, `DETACH`, `VACUUM`).
- En Capítulo 1 y Nivel 0 / Modo Consulta: solo se permiten `SELECT`, `SHOW` y `DESCRIBE`.
- En Capítulos 2 a 5: permitir `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `ALTER`, `DROP`, `START TRANSACTION` (traducir a `BEGIN`), `COMMIT`, `ROLLBACK`, `SAVEPOINT` y `EXPLAIN` (traducir a `EXPLAIN QUERY PLAN` y explicarlo en español). Activar `PRAGMA foreign_keys = ON` internamente. Bloquear `UPDATE` y `DELETE` sin `WHERE`.
- Reiniciar la base si algo falla. Máximo 200 filas visibles.
- Traducir los errores al español con una pista (tabla o columna inexistente, falta de comillas, sintaxis).
- En "Acerca de", aclarar que es una simulación de MySQL, no un servidor MySQL real.

## Historia y Datos
- Puerto Bruma, noche del 14 de marzo de 2026. Desaparece el Jaguar de Jade de la Bóveda del museo.
- El jugador es el detective novato; la inspectora Vega lo guía.
- El culpable (**Elena Cruz**) y su cómplice (**Fabián Ortega**) NO se revelan hasta el final (Nivel 10).
- `src/db/seed.sql` debe conservar exactamente las 5 tablas (`empleados`, `salas`, `accesos`, `llamadas`, `depositos`) y sus registros originales.

## Validación
- Comparar el **RESULTADO** de la consulta del jugador con el de la solución de referencia, nunca el texto.
- Ignorar nombres de columnas y orden de filas, salvo en el Nivel 6, donde el orden importa. El orden de columnas es libre.
- Si falla, explicar la diferencia: sobran filas, faltan filas o columnas incorrectas.
- Rechazar respuestas escritas a mano (por ejemplo `SELECT 4;` sin `FROM`).
- En Capítulos 2–5 de modificación/DDL: cada nivel usa una copia nueva de la base preparada con su `preparación`, con botón para reiniciar, y valida el estado final con su `comprobación`.
- Todo nivel simulado debe indicarlo explícitamente en pantalla y validarse comparando opciones o huecos sin fingir ejecución en servidor.

## Escena 3D y UX
- Estilo noir low poly hecho únicamente con geometrías de Three.js, sin modelos ni imágenes externas.
- Oficina del detective (escritorio, lámpara, lluvia en la ventana) con tres puntos clicables: computadora (editor SQL), tablero de corcho (evidencias con hilo rojo) y archivero (esquema y glosario).
- Maqueta del museo que ilumina la sala relacionada con cada pista.
- Transiciones suaves de cámara. Editor y resultados siempre en panel HTML legible, nunca como textura 3D.
- Responsive (en móvil el panel ocupa la pantalla), botón de silencio, opción de reducir movimiento, 60 fps como meta y aviso claro si no hay WebGL.

## Pruebas obligatorias
- Cada solución de referencia se ejecuta sin error y aprueba su nivel.
- Una consulta incorrecta por nivel es rechazada.
- Partida completa del Capítulo 1 al 6 en el navegador, sin errores en consola.

## Despliegue
1. `npm run build` y `npm test` sin errores.
2. Subir el código a GitHub.
3. Desplegar con Vercel CLI (`npx vercel --prod`), framework Vite, salida `dist`.
4. Verificar URL pública, carga de `.wasm` y jugabilidad.
