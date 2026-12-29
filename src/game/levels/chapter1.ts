import type { LevelDefinition } from '../types';

export const CHAPTER_1_LEVELS: LevelDefinition[] = [
  {
    id: '1',
    chapter: 1,
    order: 10,
    code: 'N1',
    concept: 'SELECT *',
    title: 'La lista de sospechosos',
    dialogue:
      'Inspectora Vega: «Bienvenido a Puerto Bruma, novato. Anoche, 14 de marzo de 2026, desapareció el Jaguar de Jade de la Bóveda del museo. Empecemos por ver a todo el personal registrado».',
    miniLesson: {
      title: 'Leer una tabla completa con SELECT *',
      explanation:
        'En SQL, SELECT elige qué columnas ver y FROM indica de qué tabla. El asterisco (*) significa «todas las columnas».',
      exampleSql: 'SELECT * FROM libros;',
      exampleCaption: 'Muestra todas las filas y columnas de una tabla llamada «libros».',
    },
    objective: 'Muestra todo sobre los empleados',
    hints: [
      'Usa SELECT * seguido de FROM y el nombre de la tabla.',
      'La tabla del personal del museo se llama empleados.',
      'Escribe: SELECT * FROM empleados;',
    ],
    evidence: {
      id: 'ev-1',
      title: 'Plantilla del museo',
      detail: '8 empleados trabajan en el museo: dirección, guardias, curaduría, restauración, seguridad, limpieza y guía.',
      roomId: 1,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql: 'SELECT * FROM empleados;',
    wrongQueryForTest: 'SELECT * FROM salas;',
  },
  {
    id: '2',
    chapter: 1,
    order: 20,
    code: 'N2',
    concept: 'Columnas',
    title: 'Nombres y cargos',
    dialogue:
      'Inspectora Vega: «Demasiados números en pantalla. Necesito una lista limpia con solo el nombre y el puesto de cada persona para el expediente».',
    miniLesson: {
      title: 'Elegir columnas específicas',
      explanation:
        'En lugar de *, escribe los nombres exactos de las columnas separados por comas.',
      exampleSql: 'SELECT titulo, autor FROM libros;',
      exampleCaption: 'Devuelve únicamente las columnas titulo y autor de la tabla libros.',
    },
    objective: 'Lista nombre y puesto de cada empleado',
    hints: [
      'Sustituye el asterisco (*) por las dos columnas separadas por una coma.',
      'Las columnas en empleados se llaman nombre y puesto.',
      'Escribe: SELECT nombre, puesto FROM empleados;',
    ],
    evidence: {
      id: 'ev-2',
      title: 'Roles clave identificados',
      detail: 'Solo ciertos puestos tienen acceso rutinario a piezas de alto valor o sistemas de seguridad.',
      roomId: 1,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql: 'SELECT nombre, puesto FROM empleados;',
    wrongQueryForTest: 'SELECT nombre FROM empleados;',
  },
  {
    id: '3',
    chapter: 1,
    order: 30,
    code: 'N3',
    concept: 'WHERE',
    title: 'Ubicando la Bóveda',
    dialogue:
      'Inspectora Vega: «Las bitácoras de acceso guardan el número de sala, no su nombre. Averigua qué id corresponde a la Bóveda».',
    miniLesson: {
      title: 'Filtrar filas con WHERE',
      explanation:
        'WHERE filtra qué filas aparecen según una condición. Los textos siempre van entre comillas simples.',
      exampleSql: "SELECT id FROM ciudades WHERE nombre = 'Mérida';",
      exampleCaption: 'Obtiene el id de la fila cuyo nombre es exactamente Mérida.',
    },
    objective: '¿Qué id tiene la Bóveda?',
    hints: [
      'Consulta la columna id de la tabla salas.',
      "Filtra con WHERE nombre = 'Bóveda' (no olvides las comillas simples).",
      "Escribe: SELECT id FROM salas WHERE nombre = 'Bóveda';",
    ],
    evidence: {
      id: 'ev-3',
      title: 'Sala 4: La Bóveda',
      detail: 'La Bóveda está en el piso 0 y su identificador interno es sala_id = 4.',
      roomId: 4,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql: "SELECT id FROM salas WHERE nombre = 'Bóveda';",
    wrongQueryForTest: "SELECT id FROM salas WHERE nombre = 'Vestíbulo';",
  },
  {
    id: '4',
    chapter: 1,
    order: 40,
    code: 'N4',
    concept: 'AND, BETWEEN',
    title: 'La ventana del robo',
    dialogue:
      'Inspectora Vega: «La alarma silenciosa se desactivó entre las 22:00 y las 23:00 del 14 de marzo. Revisa todos los accesos a la sala 4 en esa hora».',
    miniLesson: {
      title: 'Combinar condiciones con AND y rangos con BETWEEN',
      explanation:
        'AND exige que se cumplan ambas condiciones. BETWEEN incluye ambos extremos de un rango de números o fechas.',
      exampleSql:
        "SELECT * FROM visitas WHERE galeria_id = 2 AND fecha_hora BETWEEN '2026-05-01 10:00:00' AND '2026-05-01 12:00:00';",
      exampleCaption: 'Filtra visitas a la galería 2 ocurridas entre las 10:00 y las 12:00.',
    },
    objective:
      'Accesos (todas las columnas) a la sala 4 el 14 de marzo entre las 22:00 y las 23:00',
    hints: [
      'Consulta SELECT * FROM accesos filtrando sala_id = 4.',
      "Añade AND fecha_hora BETWEEN '2026-03-14 22:00:00' AND '2026-03-14 23:00:00'.",
      "Escribe: SELECT * FROM accesos WHERE sala_id = 4 AND fecha_hora BETWEEN '2026-03-14 22:00:00' AND '2026-03-14 23:00:00';",
    ],
    evidence: {
      id: 'ev-4',
      title: 'Acceso nocturno a la Bóveda',
      detail: 'Un único acceso a la sala 4 ocurrió a las 22:17:00 del 14 de marzo (empleado_id = 5).',
      roomId: 4,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      "SELECT * FROM accesos WHERE sala_id = 4 AND fecha_hora BETWEEN '2026-03-14 22:00:00' AND '2026-03-14 23:00:00';",
    wrongQueryForTest: 'SELECT * FROM accesos WHERE sala_id = 4;',
  },
  {
    id: '5',
    chapter: 1,
    order: 50,
    code: 'N5',
    concept: 'JOIN',
    title: 'Un rostro para el acceso',
    dialogue:
      'Inspectora Vega: «Un número de empleado no basta para el juez. Cruza los accesos con los empleados para obtener el nombre y la hora de quien entró a la Bóveda esa noche».',
    miniLesson: {
      title: 'Unir tablas con JOIN ... ON',
      explanation:
        'JOIN combina filas de dos tablas que comparten una clave (por ejemplo, empleado_id con id). Puedes dar alias cortos como a y e.',
      exampleSql:
        "SELECT c.nombre, p.fecha FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.fecha LIKE '2026-05-01%';",
      exampleCaption: 'Une pedidos con clientes y filtra por el prefijo de fecha con LIKE.',
    },
    objective: 'Nombre y hora de quien entró a la Bóveda esa noche',
    hints: [
      'Une accesos (alias a) con empleados (alias e) mediante ON e.id = a.empleado_id.',
      "Filtra por a.sala_id = 4 y la fecha de esa noche con a.fecha_hora LIKE '2026-03-14%'.",
      "Escribe: SELECT e.nombre, a.fecha_hora FROM accesos a JOIN empleados e ON e.id = a.empleado_id WHERE a.sala_id = 4 AND a.fecha_hora LIKE '2026-03-14%';",
    ],
    evidence: {
      id: 'ev-5',
      title: 'Identidad en la Bóveda',
      detail: 'El registro vincula el acceso de las 22:17 en la sala 4 con el empleado #5.',
      roomId: 4,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      "SELECT e.nombre, a.fecha_hora FROM accesos a JOIN empleados e ON e.id = a.empleado_id WHERE a.sala_id = 4 AND a.fecha_hora LIKE '2026-03-14%';",
    wrongQueryForTest:
      'SELECT e.nombre, a.fecha_hora FROM accesos a JOIN empleados e ON e.id = a.empleado_id WHERE a.sala_id = 4;',
  },
  {
    id: '6',
    chapter: 1,
    order: 60,
    code: 'N6',
    concept: 'ORDER BY',
    title: 'Cronología telefónica',
    dialogue:
      'Inspectora Vega: «Nadie burla las cámaras solo. Revisa en orden cronológico todas las llamadas que hizo o recibió el empleado 5 el 14 de marzo».',
    miniLesson: {
      title: 'Ordenar resultados con ORDER BY y agrupar condiciones OR',
      explanation:
        'ORDER BY ordena las filas (ascendente por defecto). Cuando mezclas OR y AND en WHERE, usa paréntesis alrededor del OR.',
      exampleSql:
        "SELECT * FROM mensajes WHERE (emisor_id = 9 OR receptor_id = 9) AND fecha LIKE '2026-05-01%' ORDER BY fecha;",
      exampleCaption: 'Obtiene mensajes enviados o recibidos por el usuario 9 ordenados por fecha.',
    },
    objective:
      'Llamadas del empleado 5 (hechas o recibidas) el 14, en orden de hora (todas las columnas)',
    hints: [
      'En la tabla llamadas revisa (origen_id = 5 OR destino_id = 5) entre paréntesis.',
      "Combina con AND fecha_hora LIKE '2026-03-14%' y ordena con ORDER BY fecha_hora.",
      "Escribe: SELECT * FROM llamadas WHERE (origen_id = 5 OR destino_id = 5) AND fecha_hora LIKE '2026-03-14%' ORDER BY fecha_hora;",
    ],
    evidence: {
      id: 'ev-6',
      title: 'Tres llamadas clave',
      detail: 'El empleado #5 intercambió llamadas a las 21:55, 22:15 (dos minutos antes de entrar) y 23:05 con el empleado #6.',
      roomId: 5,
    },
    mode: 'readonly',
    kind: 'query',
    orderMatters: true,
    solutionSql:
      "SELECT * FROM llamadas WHERE (origen_id = 5 OR destino_id = 5) AND fecha_hora LIKE '2026-03-14%' ORDER BY fecha_hora;",
    wrongQueryForTest:
      "SELECT * FROM llamadas WHERE (origen_id = 5 OR destino_id = 5) AND fecha_hora LIKE '2026-03-14%' ORDER BY fecha_hora DESC;",
  },
  {
    id: '7',
    chapter: 1,
    order: 70,
    code: 'N7',
    concept: 'Doble JOIN, alias',
    title: 'La red de llamadas nocturnas',
    dialogue:
      'Inspectora Vega: «Queremos ver el panorama completo desde las 21:00 de esa noche: quién llamó a quién, con nombres completos y la hora».',
    miniLesson: {
      title: 'Unir la misma tabla dos veces con alias distintos',
      explanation:
        'Si una tabla referencia dos veces a otra (origen y destino), haz dos JOIN usando alias diferentes (por ejemplo o y d).',
      exampleSql:
        "SELECT o.nombre, d.nombre, t.fecha FROM transferencias t JOIN cuentas o ON o.id = t.origen_id JOIN cuentas d ON d.id = t.destino_id WHERE t.fecha BETWEEN '2026-05-01 20:00:00' AND '2026-05-01 23:59:59';",
      exampleCaption: 'Muestra nombre de cuenta origen, cuenta destino y fecha usando doble JOIN.',
    },
    objective:
      'Quién llamó a quién esa noche, desde las 21:00: nombre de origen, nombre de destino y hora',
    hints: [
      'Haz JOIN empleados o ON o.id = l.origen_id y un segundo JOIN empleados d ON d.id = l.destino_id.',
      "Filtra l.fecha_hora BETWEEN '2026-03-14 21:00:00' AND '2026-03-14 23:59:59'.",
      "Escribe: SELECT o.nombre, d.nombre, l.fecha_hora FROM llamadas l JOIN empleados o ON o.id = l.origen_id JOIN empleados d ON d.id = l.destino_id WHERE l.fecha_hora BETWEEN '2026-03-14 21:00:00' AND '2026-03-14 23:59:59';",
    ],
    evidence: {
      id: 'ev-7',
      title: 'Comunicación coordinada',
      detail: 'Las llamadas nocturnas muestran un patrón directo entre dos personas justo antes y después del robo, mientras los guardias solo se comunicaban entre sí.',
      roomId: 5,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      "SELECT o.nombre, d.nombre, l.fecha_hora FROM llamadas l JOIN empleados o ON o.id = l.origen_id JOIN empleados d ON d.id = l.destino_id WHERE l.fecha_hora BETWEEN '2026-03-14 21:00:00' AND '2026-03-14 23:59:59';",
    wrongQueryForTest:
      'SELECT o.nombre, d.nombre, l.fecha_hora FROM llamadas l JOIN empleados o ON o.id = l.origen_id JOIN empleados d ON d.id = l.destino_id;',
  },
  {
    id: '8',
    chapter: 1,
    order: 80,
    code: 'N8',
    concept: 'GROUP BY, HAVING',
    title: 'Sigue el dinero',
    dialogue:
      'Inspectora Vega: «Conseguimos orden judicial para revisar los depósitos bancarios de marzo. Busca qué empleados acumularon más de 100000 en total ese mes».',
    miniLesson: {
      title: 'Agrupar con GROUP BY y filtrar grupos con HAVING',
      explanation:
        'GROUP BY agrupa filas por una columna para sumar (SUM) o contar (COUNT). HAVING filtra después de agrupar (WHERE no puede usar SUM).',
      exampleSql:
        "SELECT vendedor_id, SUM(importe) FROM ventas WHERE fecha LIKE '2026-05%' GROUP BY vendedor_id HAVING SUM(importe) > 50000;",
      exampleCaption: 'Suma las ventas de mayo por vendedor y muestra solo quienes superan 50000.',
    },
    objective: 'Id y total depositado de quienes recibieron más de 100000 en marzo',
    hints: [
      "En depositos, filtra WHERE fecha LIKE '2026-03%' y agrupa con GROUP BY empleado_id.",
      'Usa HAVING SUM(monto) > 100000 para quedarte solo con totales mayores a 100000.',
      "Escribe: SELECT empleado_id, SUM(monto) FROM depositos WHERE fecha LIKE '2026-03%' GROUP BY empleado_id HAVING SUM(monto) > 100000;",
    ],
    evidence: {
      id: 'ev-8',
      title: 'Movimientos bancarios atípicos',
      detail: 'Dos empleados recibieron más de 100,000 en marzo, muy por encima de su nómina regular.',
      roomId: 2,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      "SELECT empleado_id, SUM(monto) FROM depositos WHERE fecha LIKE '2026-03%' GROUP BY empleado_id HAVING SUM(monto) > 100000;",
    wrongQueryForTest: 'SELECT empleado_id, SUM(monto) FROM depositos GROUP BY empleado_id;',
  },
  {
    id: '9',
    chapter: 1,
    order: 90,
    code: 'N9',
    concept: 'Subconsulta',
    title: 'Pagos fuera de nómina',
    dialogue:
      'Inspectora Vega: «Descarta la nómina normal. Quiero los nombres de quienes recibieron depósitos que no son de nómina por más de 50000».',
    miniLesson: {
      title: 'Filtrar con una subconsulta usando IN (...)',
      explanation:
        'Una subconsulta dentro de WHERE id IN (SELECT ...) devuelve una lista de ids que se usa para filtrar la consulta principal.',
      exampleSql:
        "SELECT nombre FROM socios WHERE id IN (SELECT socio_id FROM pagos WHERE tipo <> 'Cuota' AND monto > 1000);",
      exampleCaption: 'Devuelve nombres de socios con pagos distintos de Cuota mayores a 1000.',
    },
    objective: 'Nombre de quienes tienen depósitos que no son de nómina mayores a 50000',
    hints: [
      "Primero piensa la subconsulta: SELECT empleado_id FROM depositos WHERE concepto <> 'Nómina' AND monto > 50000.",
      'Úsala dentro de SELECT nombre FROM empleados WHERE id IN (...).',
      "Escribe: SELECT nombre FROM empleados WHERE id IN (SELECT empleado_id FROM depositos WHERE concepto <> 'Nómina' AND monto > 50000);",
    ],
    evidence: {
      id: 'ev-9',
      title: 'Pagos sospechosos del 16 de marzo',
      detail: 'Dos días después del robo aparecen depósitos cuantiosos bajo conceptos de «Asesoría» y «Préstamo».',
      roomId: 3,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      "SELECT nombre FROM empleados WHERE id IN (SELECT empleado_id FROM depositos WHERE concepto <> 'Nómina' AND monto > 50000);",
    wrongQueryForTest:
      'SELECT nombre FROM empleados WHERE id IN (SELECT empleado_id FROM depositos WHERE monto > 50000);',
  },
  {
    id: '10',
    chapter: 1,
    order: 100,
    code: 'N10',
    concept: 'Caso final',
    title: 'La acusación del Jaguar de Jade',
    dialogue:
      'Inspectora Vega: «Tenemos todas las piezas sobre el tablero. Señala primero a la autora del robo y a su cómplice, y después entrega la consulta definitiva que demuestre el caso ante el juez».',
    miniLesson: {
      title: 'Combinar JOIN, agregados y subconsulta escalar',
      explanation:
        'Puedes incluir una subconsulta entre paréntesis dentro de SELECT para calcular un total por cada fila (subconsulta correlacionada) junto con MIN() y GROUP BY.',
      exampleSql:
        "SELECT u.nombre, MIN(l.fecha), (SELECT SUM(p.monto) FROM pagos p WHERE p.usuario_id = u.id AND p.tipo <> 'Cuota') FROM usuarios u JOIN logs l ON l.usuario_id = u.id WHERE u.nombre IN ('Luz','Noé') AND l.fecha LIKE '2026-05-01%' GROUP BY u.id, u.nombre;",
      exampleCaption: 'Entrega una fila por persona con su primer evento del día y suma de pagos filtrados.',
    },
    objective:
      'Entrega una fila por sospechoso: nombre, hora de su primer acceso esa noche y total de depósitos que no son de nómina',
    hints: [
      "Une empleados e con accesos a filtrando los dos nombres con IN ('Elena Cruz','Fabián Ortega') y a.fecha_hora LIKE '2026-03-14%'.",
      "Usa MIN(a.fecha_hora), GROUP BY e.id, e.nombre y una subconsulta en SELECT para SUM(monto) con d.concepto <> 'Nómina'.",
      "Escribe: SELECT e.nombre, MIN(a.fecha_hora), (SELECT SUM(monto) FROM depositos d WHERE d.empleado_id = e.id AND d.concepto <> 'Nómina') FROM empleados e JOIN accesos a ON a.empleado_id = e.id WHERE e.nombre IN ('Elena Cruz','Fabián Ortega') AND a.fecha_hora LIKE '2026-03-14%' GROUP BY e.id, e.nombre;",
    ],
    evidence: {
      id: 'ev-10',
      title: 'Expediente cerrado: El Jaguar de Jade',
      detail: 'Elena Cruz entró a la Bóveda a las 22:17 y recibió 250,000; Fabián Ortega estuvo en el Cuarto de cámaras a las 22:02, la llamó antes y después, y recibió 80,000.',
      roomId: 4,
    },
    mode: 'readonly',
    kind: 'accusation',
    accusation: {
      culpritName: 'Elena Cruz',
      accompliceName: 'Fabián Ortega',
      prompt:
        'Antes de redactar la consulta para el juez, señala en el tablero quién ejecutó el robo en la Bóveda y quién actuó como cómplice desde el Cuarto de cámaras.',
    },
    solutionSql:
      "SELECT e.nombre, MIN(a.fecha_hora), (SELECT SUM(monto) FROM depositos d WHERE d.empleado_id = e.id AND d.concepto <> 'Nómina') FROM empleados e JOIN accesos a ON a.empleado_id = e.id WHERE e.nombre IN ('Elena Cruz','Fabián Ortega') AND a.fecha_hora LIKE '2026-03-14%' GROUP BY e.id, e.nombre;",
    wrongQueryForTest:
      "SELECT e.nombre, MIN(a.fecha_hora) FROM empleados e JOIN accesos a ON a.empleado_id = e.id WHERE e.nombre IN ('Elena Cruz','Fabián Ortega') GROUP BY e.id, e.nombre;",
  },
];

export const CHAPTER_1_EPILOGUE = {
  title: 'Caso Resuelto — El Jaguar de Jade',
  summary:
    'Con tu consulta definitiva sobre el escritorio del fiscal, Elena Cruz (Curadora) y Fabián Ortega (Técnico de seguridad) no pudieron sostener su coartada. Fabián desactivó las cámaras desde el Cuarto de cámaras a las 22:02 y coordinó por teléfono a las 21:55 y 22:15 para que Elena entrara a la Bóveda a las 22:17 y sustrajera el Jaguar de Jade. Los depósitos de 250,000 y 80,000 del 16 de marzo cerraron el círculo. La pieza fue recuperada intacta antes de salir del puerto.',
  credits: [
    'Detective SQL: El Jaguar de Jade — Campaña interactiva de SQL (sintaxis MySQL)',
    'Motor SQL en el navegador: sql.js (SQLite WebAssembly) con capa de compatibilidad MySQL',
    'Editor: CodeMirror 6 · Gráficos 3D: Three.js (estilo noir low-poly)',
  ],
};
