import type { LevelDefinition } from '../types';

export const CHAPTER_3_LEVELS: LevelDefinition[] = [
  {
    id: 'B1',
    chapter: 3,
    order: 310,
    code: 'B1',
    concept: 'Normalización y ER (3FN)',
    title: 'Ordenar la hoja desordenada',
    dialogue:
      'Inspectora Vega: «El museo guardaba todo en una sola hoja de cálculo repetitiva. Asigna cada columna a su tabla correcta para llevar el modelo hasta Tercera Forma Normal (3FN)».',
    miniLesson: {
      title: 'De una hoja plana a 3FN',
      explanation:
        'En 1FN cada celda tiene un valor atómico; en 2FN cada atributo depende de toda la clave primaria; en 3FN no hay dependencias transitivas (por ejemplo, el piso depende de la sala, no del acceso).',
      exampleSql:
        '-- En lugar de repetir ciudad_nombre en cada pedido:\n-- tabla pedidos(id, cliente_id, fecha) + tabla clientes(id, nombre, ciudad_id)',
      exampleCaption: 'Separar entidades evita duplicación y anomalías al actualizar.',
    },
    tsqlNote:
      'El diseño relacional (1FN, 2FN, 3FN) y el modelo Entidad-Relación son independientes del motor y aplican igual en MySQL y SQL Server.',
    objective: 'Asigna cada columna de la hoja desordenada a la tabla correcta (hasta 3FN).',
    hints: [
      'Los datos propios de la persona (nombre, puesto) pertenecen a empleados.',
      'El piso depende de la sala (3FN), así que va en salas, no en accesos.',
      'accesos solo guarda su id, fecha_hora y las claves foráneas empleado_id y sala_id.',
    ],
    evidence: {
      id: 'ev-B1',
      title: 'Modelo ER en 3FN aprobado',
      detail: 'Se eliminaron redundancias separando empleados, salas y accesos.',
      roomId: 3,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
  {
    id: 'B2',
    chapter: 3,
    order: 320,
    code: 'B2',
    concept: 'CREATE TABLE con restricciones',
    title: 'Catálogo seguro de piezas',
    dialogue:
      'Inspectora Vega: «Creemos una tabla nueva llamada piezas con restricciones estrictas: id como clave primaria, nombre obligatorio, valor mayor que 0 y sala_id referenciando a salas».',
    miniLesson: {
      title: 'Restricciones PRIMARY KEY, NOT NULL, CHECK y FOREIGN KEY',
      explanation:
        'Las restricciones garantizan la integridad de los datos desde la propia base de datos, rechazando registros inválidos automáticamente.',
      exampleSql:
        'CREATE TABLE libros (\n  id INT PRIMARY KEY,\n  titulo VARCHAR(80) NOT NULL,\n  paginas INT CHECK (paginas > 0),\n  autor_id INT,\n  FOREIGN KEY (autor_id) REFERENCES autores(id)\n);',
      exampleCaption: 'Define clave primaria, campo obligatorio, validación positiva y clave foránea.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) la sintaxis CREATE TABLE con PRIMARY KEY, NOT NULL, CHECK y FOREIGN KEY es prácticamente idéntica (también suele usarse NVARCHAR para Unicode).',
    objective:
      'Crea `piezas` (id clave primaria, nombre obligatorio, valor mayor que 0, sala_id que referencie a salas).',
    hints: [
      'Empieza con CREATE TABLE piezas (id INT PRIMARY KEY, nombre VARCHAR(80) NOT NULL, ...',
      'Añade valor INT CHECK (valor > 0), sala_id INT, FOREIGN KEY (sala_id) REFERENCES salas(id));',
      'Escribe: CREATE TABLE piezas (id INT PRIMARY KEY, nombre VARCHAR(80) NOT NULL, valor INT CHECK (valor > 0), sala_id INT, FOREIGN KEY (sala_id) REFERENCES salas(id));',
    ],
    evidence: {
      id: 'ev-B2',
      title: 'Tabla piezas blindada',
      detail: 'La nueva tabla rechaza ids duplicados, nombres vacíos, valores <= 0 y salas inexistentes.',
      roomId: 2,
    },
    mode: 'readwrite',
    kind: 'state',
    customValidator: 'b2_piezas_constraints',
    solutionSql:
      'CREATE TABLE piezas (id INT PRIMARY KEY, nombre VARCHAR(80) NOT NULL, valor INT CHECK (valor > 0), sala_id INT, FOREIGN KEY (sala_id) REFERENCES salas(id));',
    wrongQueryForTest: 'CREATE TABLE piezas (id INT, nombre VARCHAR(80), valor INT, sala_id INT);',
  },
  {
    id: 'B3',
    chapter: 3,
    order: 330,
    code: 'B3',
    concept: 'ALTER TABLE',
    title: 'Marcar salas aseguradas',
    dialogue:
      'Inspectora Vega: «Sin borrar la tabla salas, añade una columna llamada asegurada de tipo entero con valor 0 por defecto».',
    miniLesson: {
      title: 'Evolucionar una tabla con ALTER TABLE ... ADD COLUMN',
      explanation:
        'ALTER TABLE permite agregar columnas nuevas con un valor DEFAULT para todas las filas existentes.',
      exampleSql: 'ALTER TABLE clientes ADD COLUMN activo INT DEFAULT 1;',
      exampleCaption: 'Añade la columna activo con valor inicial 1 a todos los clientes existentes.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) se omite la palabra COLUMN: se escribe ALTER TABLE salas ADD asegurada INT DEFAULT 0;',
    objective: 'Añade la columna `asegurada` a salas, con 0 por defecto.',
    hints: [
      'Usa ALTER TABLE salas ADD COLUMN ...',
      'Define el tipo INT y el valor por defecto DEFAULT 0.',
      'Escribe: ALTER TABLE salas ADD COLUMN asegurada INT DEFAULT 0;',
    ],
    evidence: {
      id: 'ev-B3',
      title: 'Columna asegurada añadida',
      detail: 'Todas las salas cuentan ahora con indicador de aseguramiento (valor inicial 0).',
      roomId: 4,
    },
    mode: 'readwrite',
    kind: 'state',
    solutionSql: 'ALTER TABLE salas ADD COLUMN asegurada INT DEFAULT 0;',
    checkSql: 'SELECT id, asegurada FROM salas;',
    wrongQueryForTest: 'ALTER TABLE salas ADD COLUMN asegurada INT DEFAULT 1;',
  },
  {
    id: 'B4',
    chapter: 3,
    order: 340,
    code: 'B4',
    concept: 'CTE y agregados',
    title: 'Resumen de accesos con WITH',
    dialogue:
      'Inspectora Vega: «Usa una expresión de tabla común (WITH) para contar los accesos por sala_id y luego únelo con salas para mostrar el nombre de cada sala y su total».',
    miniLesson: {
      title: 'Consultas legibles con CTE (WITH)',
      explanation:
        'Una CTE (Common Table Expression) define un resultado temporal con nombre al inicio de la consulta usando WITH nombre AS (...).',
      exampleSql:
        'WITH resumen AS (\n  SELECT autor_id, COUNT(*) AS total FROM libros GROUP BY autor_id\n)\nSELECT a.nombre, r.total\nFROM resumen r\nJOIN autores a ON a.id = r.autor_id;',
      exampleCaption: 'Cuenta libros por autor en una CTE y luego cruza con nombres.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) WITH funciona igual; si hay otra sentencia justo antes en el mismo lote, suele anteponerse punto y coma (;WITH).',
    objective: 'Cuenta los accesos por sala usando WITH.',
    hints: [
      'Define WITH t AS (SELECT sala_id, COUNT(*) AS n FROM accesos GROUP BY sala_id)',
      'Luego haz SELECT s.nombre, t.n FROM t JOIN salas s ON s.id = t.sala_id;',
      'Escribe: WITH t AS (SELECT sala_id, COUNT(*) AS n FROM accesos GROUP BY sala_id) SELECT s.nombre, t.n FROM t JOIN salas s ON s.id = t.sala_id;',
    ],
    evidence: {
      id: 'ev-B4',
      title: 'Conteo por sala con CTE',
      detail: 'Vestíbulo (3), Sala Maya (3), Bóveda (2), Taller (1) y Cuarto de cámaras (1).',
      roomId: 2,
    },
    mode: 'readwrite',
    kind: 'query',
    requiredStatements: ['WITH'],
    solutionSql:
      'WITH t AS (SELECT sala_id, COUNT(*) AS n FROM accesos GROUP BY sala_id) SELECT s.nombre, t.n FROM t JOIN salas s ON s.id = t.sala_id;',
    wrongQueryForTest:
      'WITH t AS (SELECT sala_id, COUNT(*) AS n FROM accesos GROUP BY sala_id) SELECT sala_id, n FROM t;',
  },
  {
    id: 'B5',
    chapter: 3,
    order: 350,
    code: 'B5',
    concept: 'Almacén de datos',
    title: 'Esquema en estrella del museo',
    dialogue:
      'Inspectora Vega: «Para analítica histórica (BI) no consultamos el sistema operativo diario: armamos un esquema en estrella. Coloca la tabla de hechos en el centro y sus dimensiones alrededor».',
    miniLesson: {
      title: 'Tabla de Hechos vs. Tablas de Dimensión',
      explanation:
        'En un esquema en estrella, la tabla de Hechos (Fact) registra eventos medibles (ej. accesos) y se conecta a Dimensiones descriptivas (quién, dónde, cuándo).',
      exampleSql:
        '-- Centro (Hechos): fact_ventas(fecha_id, tienda_id, producto_id, monto)\n-- Puntas (Dimensiones): dim_fecha, dim_tienda, dim_producto',
      exampleCaption: 'Una estrella optimiza consultas analíticas y reportes en Power BI.',
    },
    tsqlNote:
      'En el ecosistema Microsoft (SQL Server / Azure Synapse / Power BI), el esquema en estrella es el modelo recomendado para modelos semánticos.',
    objective: 'Arma un esquema de estrella (hechos: accesos; dimensiones: empleado, sala, fecha).',
    hints: [
      'La tabla central de Hechos representa el evento que ocurre muchas veces: accesos.',
      'Las tres Dimensiones describen quién (empleado), dónde (sala) y cuándo (fecha).',
      'Selecciona Hechos = accesos y Dimensiones = empleado, sala y fecha.',
    ],
    evidence: {
      id: 'ev-B5',
      title: 'Esquema en estrella diseñado',
      detail: 'Hechos: accesos conectado a dim_empleado, dim_sala y dim_fecha.',
      roomId: 1,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
];
