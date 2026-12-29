import type { LevelDefinition } from '../types';

export const LEVEL_ZERO: LevelDefinition = {
  id: '0',
  chapter: 0,
  order: 0,
  code: 'N0',
  concept: 'Fundamentos BD',
  title: 'Antes de empezar: ¿Qué es una base de datos?',
  dialogue:
    'Inspectora Vega: «Tranquilo, no necesitas saber nada de programación todavía. Mira el archivero de nuestra oficina 3D: una base de datos funciona igual que un archivero organizado con carpetas, fichas y llaves únicas».',
  miniLesson: {
    title: 'Base de datos, tabla, fila, columna y clave primaria',
    explanation:
      'Una base de datos es el archivero completo; cada tabla es un cajón (ej. empleados); cada fila es una persona/registro; cada columna es un dato (nombre, puesto); y la clave primaria (id) es el número único que identifica sin confusión a cada fila.',
    exampleSql: '-- En la tabla salas:\n-- Columnas: id | nombre      | piso\n-- Fila 1:    1 | Vestíbulo   | 1\n-- Clave (PK): id = 1',
    exampleCaption: 'Con estos 5 conceptos ya entiendes el corazón de cualquier base SQL.',
  },
  objective:
    'Relaciona cada objeto de la oficina 3D con su concepto de base de datos (Base de datos, Tabla, Fila, Columna y Clave primaria).',
  hints: [
    'El archivero completo guarda todos los cajones → Base de datos.',
    'Cada cajón etiqueta un tipo de dato (empleados, salas) → Tabla; cada ficha dentro → Fila.',
    'Un campo de la ficha (nombre) es Columna; el código único irrepetible (id) es la Clave primaria.',
  ],
  evidence: {
    id: 'ev-0',
    title: 'Fundamentos dominados',
    detail: 'Comprendes Base de datos, Tabla, Fila, Columna y Clave primaria.',
    roomId: 1,
  },
  mode: 'readonly',
  kind: 'simulated',
  simulated: true,
};

export const BRIDGE_LEVELS: LevelDefinition[] = [
  {
    id: 'P1',
    chapter: 1,
    order: 35, // Después de Nivel 3
    code: 'P1',
    concept: 'DISTINCT',
    title: 'Puente P1: Puestos sin repetir',
    dialogue:
      'Inspectora Vega: «Antes de cruzar horarios, dime qué puestos distintos existen en el museo sin repetir ninguno».',
    miniLesson: {
      title: 'Eliminar duplicados con SELECT DISTINCT',
      explanation:
        'DISTINCT delante de una columna muestra cada valor único una sola vez.',
      exampleSql: 'SELECT DISTINCT categoria FROM productos;',
      exampleCaption: 'Lista cada categoría existente sin repeticiones.',
    },
    objective: 'Lista los puestos distintos de los empleados (sin repetir).',
    hints: [
      'Usa SELECT DISTINCT seguido de la columna puesto.',
      'La tabla es empleados.',
      'Escribe: SELECT DISTINCT puesto FROM empleados;',
    ],
    evidence: {
      id: 'ev-P1',
      title: 'Catálogo de puestos',
      detail: 'Hay 7 puestos distintos en el museo (dos empleados comparten el puesto de Guardia).',
      roomId: 1,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql: 'SELECT DISTINCT puesto FROM empleados;',
    wrongQueryForTest: 'SELECT puesto FROM empleados;',
  },
  {
    id: 'P2',
    chapter: 1,
    order: 42, // Después de Nivel 4
    code: 'P2',
    concept: 'IN y LIKE',
    title: 'Puente P2: Filtros por lista y patrón',
    dialogue:
      'Inspectora Vega: «Necesito los nombres de quienes trabajan como Guardia o Guía, o cuyo nombre empiece con la letra A».',
    miniLesson: {
      title: 'Filtrar conjuntos con IN y patrones con LIKE',
      explanation:
        "IN ('a','b') equivale a múltiples OR sobre la misma columna. LIKE 'M%' busca textos que comienzan con M (% representa cualquier secuencia).",
      exampleSql: "SELECT nombre FROM socios WHERE nivel IN ('Oro','Plata') OR nombre LIKE 'C%';",
      exampleCaption: 'Combina lista de valores con búsqueda por inicial.',
    },
    objective: "Nombre de empleados con puesto 'Guardia' o 'Guía', o cuyo nombre empiece con 'A'.",
    hints: [
      "Usa puesto IN ('Guardia','Guía') combinado con OR.",
      "Para la inicial usa nombre LIKE 'A%'.",
      "Escribe: SELECT nombre FROM empleados WHERE puesto IN ('Guardia','Guía') OR nombre LIKE 'A%';",
    ],
    evidence: {
      id: 'ev-P2',
      title: 'Personal de vigilancia y dirección',
      detail: 'Ana Robles, Bruno Salas, Diego Montes y Hugo Lara coinciden con el criterio.',
      roomId: 1,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      "SELECT nombre FROM empleados WHERE puesto IN ('Guardia','Guía') OR nombre LIKE 'A%';",
    wrongQueryForTest: "SELECT nombre FROM empleados WHERE puesto IN ('Guardia','Guía');",
  },
  {
    id: 'P3',
    chapter: 1,
    order: 45, // Después de Nivel 4
    code: 'P3',
    concept: 'NULL, IS NULL',
    title: 'Puente P3: Empleados sin depósitos (LEFT JOIN)',
    dialogue:
      'Inspectora Vega: «A veces lo que NO existe es la pista más importante. Usa un LEFT JOIN con depositos y encuentra qué empleados no tienen ningún depósito registrado (d.id IS NULL)».',
    miniLesson: {
      title: 'LEFT JOIN y valores NULL (IS NULL)',
      explanation:
        'Un LEFT JOIN conserva TODAS las filas de la tabla izquierda aunque no tengan coincidencia en la derecha; cuando no hay pareja, las columnas derechas valen NULL y se filtran con IS NULL (nunca con = NULL).',
      exampleSql:
        'SELECT c.nombre FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.id IS NULL;',
      exampleCaption: 'Encuentra clientes que nunca han hecho un pedido.',
      diagram:
        '[ empleados (izq) ] ──LEFT JOIN──> [ depositos (der) ]\n  Con depósito  → fila combinada (d.id = número)\n  Sin depósito  → fila conservada con d.id = NULL  ← filtrar con WHERE d.id IS NULL',
    },
    objective: 'Nombre de los empleados que no tienen ningún registro en depositos.',
    hints: [
      'Haz SELECT nombre FROM empleados e LEFT JOIN depositos d ON d.empleado_id = e.id',
      'Filtra los que no tuvieron coincidencia con WHERE d.id IS NULL;',
      'Escribe: SELECT nombre FROM empleados e LEFT JOIN depositos d ON d.empleado_id = e.id WHERE d.id IS NULL;',
    ],
    evidence: {
      id: 'ev-P3',
      title: 'Personal sin depósitos registrados',
      detail: 'Bruno Salas, Diego Montes, Gloria Peña y Hugo Lara no tienen depósitos en el expediente.',
      roomId: 2,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      'SELECT nombre FROM empleados e LEFT JOIN depositos d ON d.empleado_id = e.id WHERE d.id IS NULL;',
    wrongQueryForTest:
      'SELECT nombre FROM empleados e JOIN depositos d ON d.empleado_id = e.id;',
  },
  {
    id: 'P4',
    chapter: 1,
    order: 75, // Después de Nivel 7
    code: 'P4',
    concept: 'COUNT y GROUP BY',
    title: 'Puente P4: Conteo de accesos por sala',
    dialogue:
      'Inspectora Vega: «Antes de sumar dinero, practica contar eventos: muestra el sala_id y cuántos accesos tiene cada sala».',
    miniLesson: {
      title: 'Contar filas por grupo con COUNT(*) y GROUP BY',
      explanation:
        'COUNT(*) cuenta cuántas filas hay en cada grupo definido por GROUP BY.',
      exampleSql: 'SELECT ciudad_id, COUNT(*) FROM tiendas GROUP BY ciudad_id;',
      exampleCaption: 'Cuenta cuántas tiendas existen en cada ciudad.',
    },
    objective: 'Muestra sala_id y la cantidad total de accesos por cada sala.',
    hints: [
      'Selecciona sala_id, COUNT(*) desde accesos.',
      'Agrupa con GROUP BY sala_id.',
      'Escribe: SELECT sala_id, COUNT(*) FROM accesos GROUP BY sala_id;',
    ],
    evidence: {
      id: 'ev-P4',
      title: 'Actividad por sala',
      detail: 'Salas 1 y 2 registran 3 accesos cada una; sala 4 tiene 2; salas 3 y 5 tienen 1.',
      roomId: 2,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql: 'SELECT sala_id, COUNT(*) FROM accesos GROUP BY sala_id;',
    wrongQueryForTest: 'SELECT COUNT(*) FROM accesos;',
  },
  {
    id: 'P5',
    chapter: 1,
    order: 85, // Después de Nivel 8
    code: 'P5',
    concept: 'CASE',
    title: 'Puente P5: Clasificar salarios con CASE',
    dialogue:
      'Inspectora Vega: «Para nuestro informe salarial, muestra el nombre de cada empleado y una etiqueta: alto si su salario es mayor o igual a 24000, o base en caso contrario».',
    miniLesson: {
      title: 'Lógica condicional con CASE WHEN ... THEN ... ELSE ... END',
      explanation:
        'CASE evalúa condiciones fila por fila y devuelve un texto o número según el resultado.',
      exampleSql:
        "SELECT titulo, CASE WHEN paginas >= 300 THEN 'largo' ELSE 'corto' END FROM libros;",
      exampleCaption: 'Clasifica cada libro como largo o corto según su extensión.',
    },
    objective:
      "Nombre y categoría salarial de cada empleado: 'alto' si salario >= 24000, o 'base' en caso contrario.",
    hints: [
      "Usa CASE WHEN salario >= 24000 THEN 'alto' ELSE 'base' END.",
      'Incluye nombre en el SELECT desde empleados.',
      "Escribe: SELECT nombre, CASE WHEN salario >= 24000 THEN 'alto' ELSE 'base' END FROM empleados;",
    ],
    evidence: {
      id: 'ev-P5',
      title: 'Escala salarial clasificada',
      detail: 'Cuatro empleados superan el umbral salarial alto (>= 24000).',
      roomId: 1,
    },
    mode: 'readonly',
    kind: 'query',
    solutionSql:
      "SELECT nombre, CASE WHEN salario >= 24000 THEN 'alto' ELSE 'base' END FROM empleados;",
    wrongQueryForTest:
      "SELECT nombre, CASE WHEN salario > 30000 THEN 'alto' ELSE 'base' END FROM empleados;",
  },
];
