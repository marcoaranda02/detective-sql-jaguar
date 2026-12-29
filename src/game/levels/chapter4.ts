import type { LevelDefinition } from '../types';

export const CHAPTER_4_LEVELS: LevelDefinition[] = [
  {
    id: 'C1',
    chapter: 4,
    order: 410,
    code: 'C1',
    concept: 'EXPLAIN',
    title: 'Detectar un recorrido completo',
    dialogue:
      'Inspectora Vega: «El sistema de bitácoras del museo tarda demasiado. Usa EXPLAIN sobre la búsqueda de accesos del empleado 5 para identificar el recorrido completo de tabla».',
    miniLesson: {
      title: 'Inspeccionar el plan de ejecución con EXPLAIN',
      explanation:
        'EXPLAIN muestra cómo el motor leerá la tabla antes de ejecutarla. Un SCAN indica recorrido completo fila por fila (lento en tablas grandes).',
      exampleSql: 'EXPLAIN SELECT * FROM visitas WHERE socio_id = 12;',
      exampleCaption: 'Muestra el plan de ejecución y su explicación en español.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) se usa SET SHOWPLAN_TEXT ON o el Plan de ejecución real en SSMS en lugar de EXPLAIN.',
    objective: 'Identifica un recorrido completo de la tabla con EXPLAIN.',
    hints: [
      'Antepón EXPLAIN a una consulta SELECT sobre accesos.',
      'Filtra WHERE empleado_id = 5.',
      'Escribe: EXPLAIN SELECT * FROM accesos WHERE empleado_id = 5;',
    ],
    evidence: {
      id: 'ev-C1',
      title: 'Cuello de botella detectado',
      detail: 'EXPLAIN confirmó SCAN accesos: sin índice, el motor revisa toda la tabla.',
      roomId: 5,
    },
    mode: 'readwrite',
    kind: 'explain',
    expectedExplainMatch: 'SCAN accesos',
    solutionSql: 'EXPLAIN SELECT * FROM accesos WHERE empleado_id = 5;',
    wrongQueryForTest: 'SELECT * FROM accesos WHERE empleado_id = 5;',
  },
  {
    id: 'C2',
    chapter: 4,
    order: 420,
    code: 'C2',
    concept: 'Índices',
    title: 'Acelerar con un índice B-Tree',
    dialogue:
      'Inspectora Vega: «Crea el índice idx_emp sobre accesos(empleado_id) para que la consulta de C1 deje de recorrer toda la tabla».',
    miniLesson: {
      title: 'Crear índices con CREATE INDEX',
      explanation:
        'Un índice B-Tree permite saltar directamente a las filas buscadas (SEARCH USING INDEX) en lugar de leer toda la tabla.',
      exampleSql: 'CREATE INDEX idx_cliente ON pedidos(cliente_id);',
      exampleCaption: 'Crea un índice sobre cliente_id en la tabla pedidos.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) CREATE INDEX crea por defecto un índice NONCLUSTERED (la clave primaria suele ser CLUSTERED).',
    objective: 'Crea `idx_emp` sobre accesos(empleado_id) y compara el plan.',
    hints: [
      'Usa CREATE INDEX idx_emp ON ...',
      'Indica la tabla y columna entre paréntesis: accesos(empleado_id).',
      'Escribe: CREATE INDEX idx_emp ON accesos(empleado_id);',
    ],
    evidence: {
      id: 'ev-C2',
      title: 'Índice idx_emp activo',
      detail: 'La búsqueda por empleado_id ahora usa SEARCH accesos USING INDEX idx_emp.',
      roomId: 5,
    },
    mode: 'readwrite',
    kind: 'state',
    explainCheckQuery: 'SELECT * FROM accesos WHERE empleado_id = 5',
    expectedExplainMatch: 'idx_emp',
    solutionSql: 'CREATE INDEX idx_emp ON accesos(empleado_id);',
    wrongQueryForTest: 'CREATE INDEX idx_otro ON accesos(sala_id);',
  },
  {
    id: 'C3',
    chapter: 4,
    order: 430,
    code: 'C3',
    concept: 'Optimizar consultas',
    title: 'Consultas sargables con rangos',
    dialogue:
      'Inspectora Vega: «Ya tenemos el índice idx_fecha sobre accesos(fecha_hora), pero alguien escribió YEAR(fecha_hora) = 2026 y rompió el uso del índice. Reescríbela como rango para aprovechar idx_fecha».',
    miniLesson: {
      title: 'Evitar funciones sobre columnas indexadas',
      explanation:
        'Aplicar una función como YEAR(fecha) impide usar el índice. Reescribir la condición como un rango (>= inicio AND < fin) permite que el motor use el índice.',
      exampleSql:
        "SELECT * FROM ventas WHERE fecha >= '2026-01-01' AND fecha < '2027-01-01';",
      exampleCaption: 'Consulta equivalente a YEAR(fecha) = 2026 que sí aprovecha el índice.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) la regla de consultas «SARGables» (Search ARGument-able) es idéntica: los rangos permiten Index Seek en lugar de Index Scan.',
    objective:
      'Reescribe `YEAR(fecha_hora) = 2026` como rango para aprovechar un índice sobre fecha_hora.',
    hints: [
      'Consulta SELECT * FROM accesos WHERE fecha_hora >= ... AND fecha_hora < ...',
      "El año 2026 va desde '2026-01-01' (inclusive) hasta '2027-01-01' (estrictamente menor).",
      "Escribe: SELECT * FROM accesos WHERE fecha_hora >= '2026-01-01' AND fecha_hora < '2027-01-01';",
    ],
    evidence: {
      id: 'ev-C3',
      title: 'Consulta optimizada (Index Seek)',
      detail: 'Al reemplazar YEAR() por un rango, el motor aprovechó idx_fecha.',
      roomId: 5,
    },
    mode: 'readwrite',
    kind: 'query',
    prepSql: 'CREATE INDEX idx_fecha ON accesos(fecha_hora);',
    expectedExplainMatch: 'idx_fecha',
    solutionSql:
      "SELECT * FROM accesos WHERE fecha_hora >= '2026-01-01' AND fecha_hora < '2027-01-01';",
    wrongQueryForTest: 'SELECT * FROM accesos WHERE YEAR(fecha_hora) = 2026;',
  },
  {
    id: 'C4',
    chapter: 4,
    order: 440,
    code: 'C4',
    concept: 'Vistas',
    title: 'Vista rápida de la Bóveda',
    dialogue:
      'Inspectora Vega: «Los guardias consultan los accesos a la Bóveda todo el tiempo. Crea una vista llamada v_boveda con todos los accesos a la sala 4».',
    miniLesson: {
      title: 'Reutilizar consultas con CREATE VIEW',
      explanation:
        'Una vista guarda una consulta SELECT bajo un nombre para consultarla luego como si fuera una tabla virtual.',
      exampleSql: 'CREATE VIEW v_guardias AS SELECT * FROM empleados WHERE puesto = \'Guardia\';',
      exampleCaption: 'Crea la vista v_guardias consultable con SELECT * FROM v_guardias.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) CREATE VIEW funciona igual, y también existe CREATE OR ALTER VIEW para actualizarla sin borrarla.',
    objective: 'Crea `v_boveda` con los accesos a la sala 4.',
    hints: [
      'Empieza con CREATE VIEW v_boveda AS ...',
      'Agrega SELECT * FROM accesos WHERE sala_id = 4;',
      'Escribe: CREATE VIEW v_boveda AS SELECT * FROM accesos WHERE sala_id = 4;',
    ],
    evidence: {
      id: 'ev-C4',
      title: 'Vista v_boveda creada',
      detail: 'La vista filtra automáticamente los accesos históricos de la sala 4.',
      roomId: 4,
    },
    mode: 'readwrite',
    kind: 'state',
    solutionSql: 'CREATE VIEW v_boveda AS SELECT * FROM accesos WHERE sala_id = 4;',
    checkSql: 'SELECT id FROM v_boveda;',
    wrongQueryForTest: 'CREATE VIEW v_boveda AS SELECT * FROM accesos WHERE sala_id = 1;',
  },
  {
    id: 'C5',
    chapter: 4,
    order: 450,
    code: 'C5',
    concept: 'Procedimientos almacenados',
    title: 'Plantilla de CREATE PROCEDURE y CALL',
    dialogue:
      'Inspectora Vega: «SQLite en el navegador no ejecuta procedimientos almacenados de MySQL, así que practicaremos con una plantilla simulada de CREATE PROCEDURE y CALL».',
    miniLesson: {
      title: 'Encapsular lógica con CREATE PROCEDURE',
      explanation:
        'En MySQL, CREATE PROCEDURE define una rutina con parámetros (IN) que luego se invoca con CALL.',
      exampleSql:
        'CREATE PROCEDURE listar_piso(IN num_piso INT)\nBEGIN\n  SELECT nombre FROM salas WHERE piso = num_piso;\nEND;\nCALL listar_piso(0);',
      exampleCaption: 'Define un procedimiento con parámetro IN y lo ejecuta con CALL.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) los parámetros llevan @ (@num_piso INT), se usa AS en vez de BEGIN obligatorio y se invoca con EXEC en lugar de CALL.',
    objective: 'Completa los huecos de la plantilla MySQL para CREATE PROCEDURE y CALL.',
    hints: [
      'Para definir un procedimiento en MySQL se usa CREATE PROCEDURE.',
      'El parámetro de entrada lleva la palabra clave IN antes del nombre.',
      'Para ejecutar el procedimiento en MySQL se escribe CALL.',
    ],
    evidence: {
      id: 'ev-C5',
      title: 'Procedimiento almacenado diseñado',
      detail: 'Plantilla de rutina reutilizable CREATE PROCEDURE / CALL validada.',
      roomId: 3,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
  {
    id: 'C6',
    chapter: 4,
    order: 460,
    code: 'C6',
    concept: 'Funciones de usuario',
    title: 'Plantilla de CREATE FUNCTION',
    dialogue:
      'Inspectora Vega: «A diferencia de un procedimiento, una función de usuario devuelve un único valor y puede usarse dentro de un SELECT. Completa la plantilla MySQL».',
    miniLesson: {
      title: 'Crear funciones escalares con CREATE FUNCTION',
      explanation:
        'En MySQL una función declara el tipo de salida con RETURNS y devuelve el valor con RETURN dentro del bloque BEGIN ... END.',
      exampleSql:
        'CREATE FUNCTION doble(x INT) RETURNS INT DETERMINISTIC\nBEGIN\n  RETURN x * 2;\nEND;',
      exampleCaption: 'Función que recibe un entero y devuelve su doble.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) se escribe CREATE FUNCTION dbo.nombre(@x INT) RETURNS INT AS BEGIN RETURN ... END; y se llama siempre con el esquema (dbo.nombre).',
    objective: 'Completa los huecos de la plantilla MySQL para CREATE FUNCTION.',
    hints: [
      'La cabecera comienza con CREATE FUNCTION.',
      'El tipo devuelto en la cabecera usa RETURNS (en plural) y la sentencia interna usa RETURN (en singular).',
      'Completa: CREATE FUNCTION, RETURNS y RETURN.',
    ],
    evidence: {
      id: 'ev-C6',
      title: 'Función de usuario diseñada',
      detail: 'Plantilla CREATE FUNCTION / RETURNS / RETURN completada correctamente.',
      roomId: 3,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
];
