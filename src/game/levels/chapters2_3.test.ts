import { describe, expect, it } from 'vitest';
import { createSqlEngine } from '../../db/engine';
import { validateLevelExecution } from '../validator';
import { CHAPTER_2_LEVELS } from './chapter2';
import { CHAPTER_3_LEVELS } from './chapter3';

const SQL_LEVELS = [...CHAPTER_2_LEVELS, ...CHAPTER_3_LEVELS].filter((l) => l.kind !== 'simulated');

describe('Capítulos 2 y 3 — Validación obligatoria (A1–A5, B2–B4)', () => {
  for (const level of SQL_LEVELS) {
    it(`Nivel ${level.id} (${level.concept}): solución de referencia aprueba sin error`, async () => {
      const playerEngine = await createSqlEngine({ prepSql: level.prepSql, mode: level.mode });
      const refEngine = await createSqlEngine({ prepSql: level.prepSql, mode: level.mode });

      const playerRes = playerEngine.execute(level.solutionSql!);
      const outcome = validateLevelExecution(level, playerEngine, refEngine, playerRes);
      expect(outcome.ok, outcome.feedback).toBe(true);
    });

    it(`Nivel ${level.id} (${level.concept}): consulta incorrecta es rechazada`, async () => {
      const playerEngine = await createSqlEngine({ prepSql: level.prepSql, mode: level.mode });
      const refEngine = await createSqlEngine({ prepSql: level.prepSql, mode: level.mode });

      const playerRes = playerEngine.execute(level.wrongQueryForTest!);
      const outcome = validateLevelExecution(level, playerEngine, refEngine, playerRes);
      expect(outcome.ok).toBe(false);
    });
  }

  it('todos los niveles de Capítulos 2 y 3 incluyen nota "En SQL Server (T-SQL)"', () => {
    for (const lvl of [...CHAPTER_2_LEVELS, ...CHAPTER_3_LEVELS]) {
      expect(lvl.tsqlNote && lvl.tsqlNote.length > 10, `Falta nota T-SQL en ${lvl.id}`).toBe(true);
    }
  });
});
