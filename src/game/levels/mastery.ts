import type { PlayerProgress } from '../types';

export interface ConceptVariant {
  id: string;
  concept: string;
  chapter: number;
  prompt: string;
  solutionSql: string;
  orderMatters?: boolean;
}

export interface ChapterExamQuestion {
  id: string;
  chapter: number;
  /** Problem statement without naming which SQL clause to use. */
  prompt: string;
  solutionSql: string;
  orderMatters?: boolean;
}

/**
 * 3 distinct variants per core SQL concept (new question, same skill, no hints).
 * Every variant is verified automatically in Vitest.
 */
export const CONCEPT_VARIANTS: ConceptVariant[] = [
  // SELECT *
  { id: 'v-sel-1', concept: 'SELECT *', chapter: 1, prompt: 'Muestra todas las columnas y filas de la tabla salas.', solutionSql: 'SELECT * FROM salas;' },
  { id: 'v-sel-2', concept: 'SELECT *', chapter: 1, prompt: 'Muestra todo el contenido de la tabla depositos.', solutionSql: 'SELECT * FROM depositos;' },
  { id: 'v-sel-3', concept: 'SELECT *', chapter: 1, prompt: 'Muestra todo el registro de la tabla llamadas.', solutionSql: 'SELECT * FROM llamadas;' },

  // Columnas
  { id: 'v-col-1', concept: 'Columnas', chapter: 1, prompt: 'Lista nombre y piso de cada sala.', solutionSql: 'SELECT nombre, piso FROM salas;' },
  { id: 'v-col-2', concept: 'Columnas', chapter: 1, prompt: 'Lista nombre y salario de cada empleado.', solutionSql: 'SELECT nombre, salario FROM empleados;' },
  { id: 'v-col-3', concept: 'Columnas', chapter: 1, prompt: 'Lista fecha, monto y concepto de cada depósito.', solutionSql: 'SELECT fecha, monto, concepto FROM depositos;' },

  // WHERE
  { id: 'v-whr-1', concept: 'WHERE', chapter: 1, prompt: 'Muestra las salas ubicadas en el piso 0 (todas las columnas).', solutionSql: 'SELECT * FROM salas WHERE piso = 0;' },
  { id: 'v-whr-2', concept: 'WHERE', chapter: 1, prompt: 'Lista el nombre de los empleados con puesto de Guardia.', solutionSql: "SELECT nombre FROM empleados WHERE puesto = 'Guardia';" },
  { id: 'v-whr-3', concept: 'WHERE', chapter: 1, prompt: 'Muestra los depósitos cuyo concepto es Nómina (todas las columnas).', solutionSql: "SELECT * FROM depositos WHERE concepto = 'Nómina';" },

  // DISTINCT
  { id: 'v-dst-1', concept: 'DISTINCT', chapter: 1, prompt: 'Muestra los pisos distintos que existen en la tabla salas.', solutionSql: 'SELECT DISTINCT piso FROM salas;' },
  { id: 'v-dst-2', concept: 'DISTINCT', chapter: 1, prompt: 'Muestra los conceptos distintos registrados en depositos.', solutionSql: 'SELECT DISTINCT concepto FROM depositos;' },
  { id: 'v-dst-3', concept: 'DISTINCT', chapter: 1, prompt: 'Muestra los empleado_id distintos que aparecen en accesos.', solutionSql: 'SELECT DISTINCT empleado_id FROM accesos;' },

  // AND, BETWEEN
  { id: 'v-and-1', concept: 'AND, BETWEEN', chapter: 1, prompt: 'Nombre de empleados con salario entre 20000 y 40000 y estatura mayor o igual a 168.', solutionSql: 'SELECT nombre FROM empleados WHERE salario BETWEEN 20000 AND 40000 AND estatura_cm >= 168;' },
  { id: 'v-and-2', concept: 'AND, BETWEEN', chapter: 1, prompt: 'Llamadas con duración entre 30 y 150 segundos el 14 de marzo (todas las columnas).', solutionSql: "SELECT * FROM llamadas WHERE duracion_seg BETWEEN 30 AND 150 AND fecha_hora LIKE '2026-03-14%';" },
  { id: 'v-and-3', concept: 'AND, BETWEEN', chapter: 1, prompt: 'Depósitos entre 20000 y 90000 realizados en marzo 2026 (todas las columnas).', solutionSql: "SELECT * FROM depositos WHERE monto BETWEEN 20000 AND 90000 AND fecha LIKE '2026-03%';" },

  // IN y LIKE
  { id: 'v-inl-1', concept: 'IN y LIKE', chapter: 1, prompt: 'Nombre de empleados cuyo puesto es Curadora o Restauradora.', solutionSql: "SELECT nombre FROM empleados WHERE puesto IN ('Curadora','Restauradora');" },
  { id: 'v-inl-2', concept: 'IN y LIKE', chapter: 1, prompt: 'Nombre de salas que empiecen con la palabra Sala o sean Bóveda.', solutionSql: "SELECT nombre FROM salas WHERE nombre LIKE 'Sala%' OR nombre = 'Bóveda';" },
  { id: 'v-inl-3', concept: 'IN y LIKE', chapter: 1, prompt: 'Depósitos cuyo concepto esté en Asesoría o Préstamo (todas las columnas).', solutionSql: "SELECT * FROM depositos WHERE concepto IN ('Asesoría','Préstamo');" },

  // NULL, IS NULL
  { id: 'v-nul-1', concept: 'NULL, IS NULL', chapter: 1, prompt: 'Nombre de empleados que nunca recibieron una llamada (destino_id).', solutionSql: 'SELECT e.nombre FROM empleados e LEFT JOIN llamadas l ON l.destino_id = e.id WHERE l.id IS NULL;' },
  { id: 'v-nul-2', concept: 'NULL, IS NULL', chapter: 1, prompt: 'Nombre de salas sin accesos el 15 de marzo de 2026.', solutionSql: "SELECT s.nombre FROM salas s LEFT JOIN accesos a ON a.sala_id = s.id AND a.fecha_hora LIKE '2026-03-15%' WHERE a.id IS NULL;" },
  { id: 'v-nul-3', concept: 'NULL, IS NULL', chapter: 1, prompt: 'Nombre de empleados sin depósitos fuera de nómina.', solutionSql: "SELECT e.nombre FROM empleados e LEFT JOIN depositos d ON d.empleado_id = e.id AND d.concepto <> 'Nómina' WHERE d.id IS NULL;" },

  // JOIN
  { id: 'v-joi-1', concept: 'JOIN', chapter: 1, prompt: 'Nombre de cada sala y la fecha_hora de sus accesos.', solutionSql: 'SELECT s.nombre, a.fecha_hora FROM accesos a JOIN salas s ON s.id = a.sala_id;' },
  { id: 'v-joi-2', concept: 'JOIN', chapter: 1, prompt: 'Nombre del empleado y monto de cada depósito registrado.', solutionSql: 'SELECT e.nombre, d.monto FROM depositos d JOIN empleados e ON e.id = d.empleado_id;' },
  { id: 'v-joi-3', concept: 'JOIN', chapter: 1, prompt: 'Nombre del empleado y fecha_hora de todos sus accesos al Vestíbulo (sala 1).', solutionSql: 'SELECT e.nombre, a.fecha_hora FROM accesos a JOIN empleados e ON e.id = a.empleado_id WHERE a.sala_id = 1;' },

  // ORDER BY
  { id: 'v-ord-1', concept: 'ORDER BY', chapter: 1, prompt: 'Nombre y salario de empleados ordenados de mayor a menor salario.', solutionSql: 'SELECT nombre, salario FROM empleados ORDER BY salario DESC;', orderMatters: true },
  { id: 'v-ord-2', concept: 'ORDER BY', chapter: 1, prompt: 'Nombre y estatura_cm de empleados ordenados del más bajo al más alto.', solutionSql: 'SELECT nombre, estatura_cm FROM empleados ORDER BY estatura_cm ASC;', orderMatters: true },
  { id: 'v-ord-3', concept: 'ORDER BY', chapter: 1, prompt: 'Id y duracion_seg de las llamadas ordenadas de la más larga a la más corta.', solutionSql: 'SELECT id, duracion_seg FROM llamadas ORDER BY duracion_seg DESC;', orderMatters: true },

  // COUNT y GROUP BY
  { id: 'v-cnt-1', concept: 'COUNT y GROUP BY', chapter: 1, prompt: 'Cuenta cuántos empleados hay por cada puesto.', solutionSql: 'SELECT puesto, COUNT(*) FROM empleados GROUP BY puesto;' },
  { id: 'v-cnt-2', concept: 'COUNT y GROUP BY', chapter: 1, prompt: 'Cuenta cuántos accesos realizó cada empleado_id.', solutionSql: 'SELECT empleado_id, COUNT(*) FROM accesos GROUP BY empleado_id;' },
  { id: 'v-cnt-3', concept: 'COUNT y GROUP BY', chapter: 1, prompt: 'Cuenta cuántas llamadas originó cada origen_id.', solutionSql: 'SELECT origen_id, COUNT(*) FROM llamadas GROUP BY origen_id;' },

  // GROUP BY, HAVING
  { id: 'v-hav-1', concept: 'GROUP BY, HAVING', chapter: 1, prompt: 'Puestos que tienen más de 1 empleado (puesto y cantidad).', solutionSql: 'SELECT puesto, COUNT(*) FROM empleados GROUP BY puesto HAVING COUNT(*) > 1;' },
  { id: 'v-hav-2', concept: 'GROUP BY, HAVING', chapter: 1, prompt: 'Sala_id y cantidad de accesos de las salas con 2 o más accesos.', solutionSql: 'SELECT sala_id, COUNT(*) FROM accesos GROUP BY sala_id HAVING COUNT(*) >= 2;' },
  { id: 'v-hav-3', concept: 'GROUP BY, HAVING', chapter: 1, prompt: 'Origen_id y duración total de quienes superan 150 segundos en llamadas salientes.', solutionSql: 'SELECT origen_id, SUM(duracion_seg) FROM llamadas GROUP BY origen_id HAVING SUM(duracion_seg) > 150;' },

  // CASE
  { id: 'v-cas-1', concept: 'CASE', chapter: 1, prompt: "Nombre de sala y nivel: 'sótano' si piso = 0, si no 'superior'.", solutionSql: "SELECT nombre, CASE WHEN piso = 0 THEN 'sótano' ELSE 'superior' END FROM salas;" },
  { id: 'v-cas-2', concept: 'CASE', chapter: 1, prompt: "Id de llamada y tipo: 'larga' si duracion_seg >= 90, si no 'corta'.", solutionSql: "SELECT id, CASE WHEN duracion_seg >= 90 THEN 'larga' ELSE 'corta' END FROM llamadas;" },
  { id: 'v-cas-3', concept: 'CASE', chapter: 1, prompt: "Id de depósito y alerta: 'revisar' si monto >= 80000, si no 'normal'.", solutionSql: "SELECT id, CASE WHEN monto >= 80000 THEN 'revisar' ELSE 'normal' END FROM depositos;" },

  // Subconsulta
  { id: 'v-sub-1', concept: 'Subconsulta', chapter: 1, prompt: 'Nombre de empleados con salario superior al salario promedio del museo.', solutionSql: 'SELECT nombre FROM empleados WHERE salario > (SELECT AVG(salario) FROM empleados);' },
  { id: 'v-sub-2', concept: 'Subconsulta', chapter: 1, prompt: 'Nombre de salas que tuvieron algún acceso el 13 de marzo de 2026.', solutionSql: "SELECT nombre FROM salas WHERE id IN (SELECT sala_id FROM accesos WHERE fecha_hora LIKE '2026-03-13%');" },
  { id: 'v-sub-3', concept: 'Subconsulta', chapter: 1, prompt: 'Nombre del empleado con el salario más alto.', solutionSql: 'SELECT nombre FROM empleados WHERE salario = (SELECT MAX(salario) FROM empleados);' },

  // Maestría (Cap 6)
  { id: 'v-m1-1', concept: 'Subconsulta correlacionada', chapter: 6, prompt: 'Primer acceso (mínima fecha_hora) de cada empleado_id.', solutionSql: 'SELECT a.empleado_id, a.fecha_hora FROM accesos a WHERE a.fecha_hora = (SELECT MIN(b.fecha_hora) FROM accesos b WHERE b.empleado_id = a.empleado_id);' },
  { id: 'v-m1-2', concept: 'Subconsulta correlacionada', chapter: 6, prompt: 'Depósito de mayor monto de cada empleado_id (empleado_id y monto).', solutionSql: 'SELECT d.empleado_id, d.monto FROM depositos d WHERE d.monto = (SELECT MAX(d2.monto) FROM depositos d2 WHERE d2.empleado_id = d.empleado_id);' },
  { id: 'v-m1-3', concept: 'Subconsulta correlacionada', chapter: 6, prompt: 'Llamada más larga (origen_id y duracion_seg) de cada origen_id.', solutionSql: 'SELECT l.origen_id, l.duracion_seg FROM llamadas l WHERE l.duracion_seg = (SELECT MAX(l2.duracion_seg) FROM llamadas l2 WHERE l2.origen_id = l.origen_id);' },

  { id: 'v-m2-1', concept: 'NOT EXISTS', chapter: 6, prompt: 'Nombre de empleados que nunca recibieron un depósito.', solutionSql: 'SELECT nombre FROM empleados e WHERE NOT EXISTS (SELECT 1 FROM depositos d WHERE d.empleado_id = e.id);' },
  { id: 'v-m2-2', concept: 'NOT EXISTS', chapter: 6, prompt: 'Nombre de empleados que nunca entraron a la sala 4 (Bóveda).', solutionSql: 'SELECT nombre FROM empleados e WHERE NOT EXISTS (SELECT 1 FROM accesos a WHERE a.empleado_id = e.id AND a.sala_id = 4);' },
  { id: 'v-m2-3', concept: 'NOT EXISTS', chapter: 6, prompt: 'Nombre de salas sin accesos registrados el 15 de marzo.', solutionSql: "SELECT nombre FROM salas s WHERE NOT EXISTS (SELECT 1 FROM accesos a WHERE a.sala_id = s.id AND a.fecha_hora LIKE '2026-03-15%');" },

  { id: 'v-m3-1', concept: 'RANK', chapter: 6, prompt: 'Clasifica a los empleados por estatura_cm de mayor a menor (nombre, estatura_cm, rango).', solutionSql: 'SELECT nombre, estatura_cm, RANK() OVER (ORDER BY estatura_cm DESC) FROM empleados;' },
  { id: 'v-m3-2', concept: 'RANK', chapter: 6, prompt: 'Clasifica los depósitos por monto de mayor a menor (id, monto, rango).', solutionSql: 'SELECT id, monto, RANK() OVER (ORDER BY monto DESC) FROM depositos;' },
  { id: 'v-m3-3', concept: 'RANK', chapter: 6, prompt: 'Clasifica las llamadas por duracion_seg de mayor a menor (id, duracion_seg, rango).', solutionSql: 'SELECT id, duracion_seg, RANK() OVER (ORDER BY duracion_seg DESC) FROM llamadas;' },
];

/**
 * Chapter exams: new problems, no hints, no SQL clause names given. Passing score: 80%.
 */
export const CHAPTER_EXAMS: Record<number, ChapterExamQuestion[]> = {
  1: [
    { id: 'ex1-1', chapter: 1, prompt: 'Obtén el nombre y salario de las personas que ganan menos de 15000.', solutionSql: 'SELECT nombre, salario FROM empleados WHERE salario < 15000;' },
    { id: 'ex1-2', chapter: 1, prompt: 'Muestra el nombre de cada empleado que entró a la Sala Maya (sala 2) el 14 de marzo.', solutionSql: "SELECT e.nombre FROM accesos a JOIN empleados e ON e.id = a.empleado_id WHERE a.sala_id = 2 AND a.fecha_hora LIKE '2026-03-14%';" },
    { id: 'ex1-3', chapter: 1, prompt: 'Calcula el total de segundos en llamadas salientes por cada persona que originó llamadas (origen_id y total).', solutionSql: 'SELECT origen_id, SUM(duracion_seg) FROM llamadas GROUP BY origen_id;' },
    { id: 'ex1-4', chapter: 1, prompt: 'Lista los nombres de las personas que ganan por encima del promedio del museo.', solutionSql: 'SELECT nombre FROM empleados WHERE salario > (SELECT AVG(salario) FROM empleados);' },
    { id: 'ex1-5', chapter: 1, prompt: 'Muestra las salas ordenadas del piso más alto al más bajo (nombre y piso).', solutionSql: 'SELECT nombre, piso FROM salas ORDER BY piso DESC, nombre ASC;', orderMatters: true },
  ],
  6: [
    { id: 'ex6-1', chapter: 6, prompt: 'Encuentra los nombres de empleados que no tienen ningún acceso a la Bóveda (sala 4).', solutionSql: 'SELECT nombre FROM empleados e WHERE NOT EXISTS (SELECT 1 FROM accesos a WHERE a.empleado_id = e.id AND a.sala_id = 4);' },
    { id: 'ex6-2', chapter: 6, prompt: 'Muestra id, fecha_hora y la fecha_hora del acceso inmediatamente anterior en el museo.', solutionSql: 'SELECT id, fecha_hora, LAG(fecha_hora) OVER (ORDER BY fecha_hora) FROM accesos;' },
    { id: 'ex6-3', chapter: 6, prompt: 'Genera los números enteros del 1 al 5 en una sola columna.', solutionSql: 'WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 5) SELECT n FROM s;' },
    { id: 'ex6-4', chapter: 6, prompt: 'Clasifica a los empleados del más alto al más bajo en estatura (nombre, estatura_cm y posición).', solutionSql: 'SELECT nombre, estatura_cm, RANK() OVER (ORDER BY estatura_cm DESC) FROM empleados;' },
    { id: 'ex6-5', chapter: 6, prompt: 'Obtén el empleado_id y monto del depósito máximo recibido por cada empleado con depósitos.', solutionSql: 'SELECT d.empleado_id, d.monto FROM depositos d WHERE d.monto = (SELECT MAX(d2.monto) FROM depositos d2 WHERE d2.empleado_id = d.empleado_id);' },
  ],
};

/**
 * Returns daily "cold cases" prioritizing previously failed levels/concepts.
 */
export function getDailyColdCases(progress: PlayerProgress, count = 3): ConceptVariant[] {
  const scored = CONCEPT_VARIANTS.map((v) => {
    const masteryDays = (progress.masteryDates[v.concept] ?? []).length;
    const isCompleted = Object.values(progress.completedVariants).some(() => false);
    const priority =
      (progress.failedAttempts[v.id] ?? 0) * 5 +
      (masteryDays < 2 ? 3 : 0) +
      (isCompleted ? 0 : 1);
    return { v, priority };
  });
  scored.sort((a, b) => b.priority - a.priority);
  return scored.slice(0, count).map((s) => s.v);
}

/**
 * Computes mastery status per concept:
 * A concept is mastered ("Dominado") once solved without hints on >= 2 distinct dates.
 */
export function getSkillMap(progress: PlayerProgress): {
  concept: string;
  distinctDays: number;
  mastered: boolean;
}[] {
  const concepts = Array.from(new Set(CONCEPT_VARIANTS.map((v) => v.concept)));
  return concepts.map((concept) => {
    const days = new Set(progress.masteryDates[concept] ?? []).size;
    return {
      concept,
      distinctDays: days,
      mastered: days >= 2,
    };
  });
}
