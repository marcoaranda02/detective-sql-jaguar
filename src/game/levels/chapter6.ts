import type { LevelDefinition } from '../types';

export const CHAPTER_6_LEVELS: LevelDefinition[] = [
  {
    id: 'M1',
    chapter: 6,
    order: 610,
    code: 'M1',
    concept: 'Subconsulta correlacionada',
    title: 'Último acceso de cada empleado',
    dialogue:
      'Inspectora Vega: «Bienvenido a la fase de Maestría. Obtén el empleado_id y fecha_hora del último acceso registrado para cada empleado usando una subconsulta correlacionada».',
    miniLesson: {
      title: 'Subconsulta correlacionada por fila externa',
      explanation:
        'Una subconsulta correlacionada referencia una columna de la consulta exterior (por ejemplo b.empleado_id = a.empleado_id) para calcular un máximo por grupo.',
      exampleSql:
        'SELECT p.cliente_id, p.fecha FROM pedidos p WHERE p.fecha = (SELECT MAX(p2.fecha) FROM pedidos p2 WHERE p2.cliente_id = p.cliente_id);',
      exampleCaption: 'Devuelve la fecha más reciente de pedido por cada cliente.',
    },
    objective: 'Último acceso de cada empleado',
    hints: [
      'Consulta a.empleado_id, a.fecha_hora FROM accesos a.',
      'Compara WHERE a.fecha_hora = (SELECT MAX(b.fecha_hora) FROM accesos b WHERE b.empleado_id = a.empleado_id).',
      'Escribe: SELECT a.empleado_id, a.fecha_hora FROM accesos a WHERE a.fecha_hora = (SELECT MAX(b.fecha_hora) FROM accesos b WHERE b.empleado_id = a.empleado_id);',
    ],
    evidence: {
      id: 'ev-M1',
      title: 'Últimos movimientos trazados',
      detail: 'Subconsulta correlacionada completada con exactitud.',
      roomId: 4,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      'SELECT a.empleado_id, a.fecha_hora FROM accesos a WHERE a.fecha_hora = (SELECT MAX(b.fecha_hora) FROM accesos b WHERE b.empleado_id = a.empleado_id);',
    wrongQueryForTest: 'SELECT empleado_id, fecha_hora FROM accesos;',
  },
  {
    id: 'M2',
    chapter: 6,
    order: 620,
    code: 'M2',
    concept: 'NOT EXISTS',
    title: 'Quienes nunca hicieron una llamada',
    dialogue:
      'Inspectora Vega: «Encuentra los nombres de los empleados que nunca originaron una llamada usando NOT EXISTS».',
    miniLesson: {
      title: 'Anti-join eficiente con NOT EXISTS',
      explanation:
        'NOT EXISTS devuelve verdadero cuando la subconsulta correlacionada no encuentra ninguna fila coincidente (y no sufre trampas con valores NULL como NOT IN).',
      exampleSql:
        'SELECT nombre FROM autores a WHERE NOT EXISTS (SELECT 1 FROM libros l WHERE l.autor_id = a.id);',
      exampleCaption: 'Lista autores sin ningún libro publicado.',
    },
    objective: 'Empleados que nunca hicieron una llamada',
    hints: [
      'Consulta SELECT nombre FROM empleados e WHERE NOT EXISTS (...).',
      'Dentro del paréntesis busca SELECT 1 FROM llamadas l WHERE l.origen_id = e.id.',
      'Escribe: SELECT nombre FROM empleados e WHERE NOT EXISTS (SELECT 1 FROM llamadas l WHERE l.origen_id = e.id);',
    ],
    evidence: {
      id: 'ev-M2',
      title: 'Sin llamadas salientes',
      detail: 'Bruno Salas, Carla Ibarra y Gloria Peña nunca originaron llamadas.',
      roomId: 5,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      'SELECT nombre FROM empleados e WHERE NOT EXISTS (SELECT 1 FROM llamadas l WHERE l.origen_id = e.id);',
    wrongQueryForTest:
      'SELECT nombre FROM empleados e WHERE EXISTS (SELECT 1 FROM llamadas l WHERE l.origen_id = e.id);',
  },
  {
    id: 'M3',
    chapter: 6,
    order: 630,
    code: 'M3',
    concept: 'RANK',
    title: 'Ranking salarial con función de ventana',
    dialogue:
      'Inspectora Vega: «Usa la función de ventana RANK() OVER (...) para clasificar a los empleados de mayor a menor salario».',
    miniLesson: {
      title: 'Funciones de ventana: RANK() OVER (ORDER BY ...)',
      explanation:
        'Las funciones de ventana calculan métricas sobre un conjunto de filas sin colapsarlas como GROUP BY. RANK() asigna posiciones según el orden indicado.',
      exampleSql: 'SELECT nombre, puntos, RANK() OVER (ORDER BY puntos DESC) FROM jugadores;',
      exampleCaption: 'Asigna posición 1 al puntaje más alto conservando todas las filas.',
    },
    objective: 'Clasificar salarios',
    hints: [
      'Selecciona nombre, salario y la función RANK() OVER (...).',
      'Dentro de OVER ordena por salario DESC.',
      'Escribe: SELECT nombre, salario, RANK() OVER (ORDER BY salario DESC) FROM empleados;',
    ],
    evidence: {
      id: 'ev-M3',
      title: 'Escalafón salarial generado',
      detail: 'Ranking completo del 1 (Ana Robles, 52000) al 8 (Gloria Peña, 11000).',
      roomId: 1,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      'SELECT nombre, salario, RANK() OVER (ORDER BY salario DESC) FROM empleados;',
    wrongQueryForTest:
      'SELECT nombre, salario, RANK() OVER (ORDER BY salario ASC) FROM empleados;',
  },
  {
    id: 'M4',
    chapter: 6,
    order: 640,
    code: 'M4',
    concept: 'LAG',
    title: 'Secuencia de llamadas con LAG',
    dialogue:
      'Inspectora Vega: «Compara cada llamada con la inmediatamente anterior en el tiempo mostrando id, fecha_hora y la fecha_hora previa usando LAG()».',
    miniLesson: {
      title: 'Mirar la fila anterior con LAG(...) OVER (ORDER BY ...)',
      explanation:
        'LAG(columna) obtiene el valor de la fila anterior según el orden especificado (devuelve NULL en la primera fila).',
      exampleSql:
        'SELECT id, hora, LAG(hora) OVER (ORDER BY hora) FROM eventos;',
      exampleCaption: 'Muestra cada evento junto a la hora del evento previo.',
    },
    objective: 'Cada llamada junto a la hora de la anterior',
    hints: [
      'Selecciona id, fecha_hora y LAG(fecha_hora) OVER (...).',
      'Ordena la ventana por ORDER BY fecha_hora sobre la tabla llamadas.',
      'Escribe: SELECT id, fecha_hora, LAG(fecha_hora) OVER (ORDER BY fecha_hora) FROM llamadas;',
    ],
    evidence: {
      id: 'ev-M4',
      title: 'Intervalos entre llamadas analizados',
      detail: 'LAG reveló la secuencia exacta de llamadas previas al robo.',
      roomId: 5,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      'SELECT id, fecha_hora, LAG(fecha_hora) OVER (ORDER BY fecha_hora) FROM llamadas;',
    wrongQueryForTest: 'SELECT id, fecha_hora, fecha_hora FROM llamadas;',
  },
  {
    id: 'M5',
    chapter: 6,
    order: 650,
    code: 'M5',
    concept: 'CTE recursiva',
    title: 'Serie de horas de guardia (18 a 23)',
    dialogue:
      'Inspectora Vega: «Último reto de maestría: genera una serie con las horas enteras del 18 al 23 usando una CTE recursiva (WITH RECURSIVE)».',
    miniLesson: {
      title: 'Generar secuencias con WITH RECURSIVE',
      explanation:
        'Una CTE recursiva combina un caso base (SELECT 1) con UNION ALL y un paso recursivo detenido por una condición WHERE.',
      exampleSql:
        'WITH RECURSIVE nums(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM nums WHERE n < 5) SELECT n FROM nums;',
      exampleCaption: 'Genera los números del 1 al 5 sin necesitar ninguna tabla física.',
    },
    objective: 'Generar las horas de 18 a 23',
    hints: [
      'Declara WITH RECURSIVE h(n) AS (SELECT 18 UNION ALL SELECT n + 1 FROM h WHERE n < 23)',
      'Finaliza consultando SELECT n FROM h;',
      'Escribe: WITH RECURSIVE h(n) AS (SELECT 18 UNION ALL SELECT n + 1 FROM h WHERE n < 23) SELECT n FROM h;',
    ],
    evidence: {
      id: 'ev-M5',
      title: 'Maestría SQL completada',
      detail: 'Serie recursiva 18–23 generada para auditar huecos horarios sin accesos.',
      roomId: 4,
    },
    mode: 'readonly',
    kind: 'query',
    requiredStatements: ['WITH'],
    solutionSql:
      'WITH RECURSIVE h(n) AS (SELECT 18 UNION ALL SELECT n + 1 FROM h WHERE n < 23) SELECT n FROM h;',
    wrongQueryForTest:
      'WITH RECURSIVE h(n) AS (SELECT 18 UNION ALL SELECT n + 1 FROM h WHERE n < 20) SELECT n FROM h;',
  },
];
