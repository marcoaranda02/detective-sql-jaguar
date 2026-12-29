import { describe, expect, it } from 'vitest';
import { createSqlEngine } from '../../db/engine';
import { validateLevelExecution } from '../validator';
import { CHAPTER_1_LEVELS } from './chapter1';

describe('Capítulo 1 — Validación obligatoria de niveles 1 a 10', () => {
  for (const level of CHAPTER_1_LEVELS) {
    it(`Nivel ${level.id} (${level.concept}): la solución de referencia aprueba sin error`, async () => {
      const playerEngine = await createSqlEngine({ prepSql: level.prepSql, mode: level.mode });
      const refEngine = await createSqlEngine({ prepSql: level.prepSql, mode: level.mode });

      const playerRes = playerEngine.execute(level.solutionSql!);
      const outcome = validateLevelExecution(level, playerEngine, refEngine, playerRes);
      expect(outcome.ok, outcome.feedback).toBe(true);
    });

    it(`Nivel ${level.id} (${level.concept}): una consulta incorrecta es rechazada`, async () => {
      const playerEngine = await createSqlEngine({ prepSql: level.prepSql, mode: level.mode });
      const refEngine = await createSqlEngine({ prepSql: level.prepSql, mode: level.mode });

      const playerRes = playerEngine.execute(level.wrongQueryForTest!);
      const outcome = validateLevelExecution(level, playerEngine, refEngine, playerRes);
      expect(outcome.ok).toBe(false);
    });
  }

  it('rechaza respuestas escritas a mano sin FROM (ej. SELECT 4; en Nivel 3)', async () => {
    const level3 = CHAPTER_1_LEVELS.find((l) => l.id === '3')!;
    const playerEngine = await createSqlEngine({ mode: 'readonly' });
    const refEngine = await createSqlEngine({ mode: 'readonly' });

    const hardcoded = playerEngine.execute('SELECT 4;');
    const outcome = validateLevelExecution(level3, playerEngine, refEngine, hardcoded);
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe('hardcoded');
  });

  it('ignora nombres de columnas y orden de columnas (Nivel 2 invertido aprueba)', async () => {
    const level2 = CHAPTER_1_LEVELS.find((l) => l.id === '2')!;
    const playerEngine = await createSqlEngine({ mode: 'readonly' });
    const refEngine = await createSqlEngine({ mode: 'readonly' });

    const swapped = playerEngine.execute('SELECT puesto AS cargo, nombre AS persona FROM empleados;');
    const outcome = validateLevelExecution(level2, playerEngine, refEngine, swapped);
    expect(outcome.ok).toBe(true);
  });

  it('exige orden exacto de filas en Nivel 6 (ORDER BY)', async () => {
    const level6 = CHAPTER_1_LEVELS.find((l) => l.id === '6')!;
    const playerEngine = await createSqlEngine({ mode: 'readonly' });
    const refEngine = await createSqlEngine({ mode: 'readonly' });

    const descOrder = playerEngine.execute(
      "SELECT * FROM llamadas WHERE (origen_id = 5 OR destino_id = 5) AND fecha_hora LIKE '2026-03-14%' ORDER BY fecha_hora DESC;",
    );
    const outcome = validateLevelExecution(level6, playerEngine, refEngine, descOrder);
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe('order');
  });
});
