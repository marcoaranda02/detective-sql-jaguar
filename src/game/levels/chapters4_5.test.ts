import { describe, expect, it } from 'vitest';
import { createSqlEngine } from '../../db/engine';
import { validateLevelExecution } from '../validator';
import { CHAPTER_4_LEVELS } from './chapter4';
import { CHAPTER_5_LEVELS } from './chapter5';

const SQL_LEVELS = [...CHAPTER_4_LEVELS, ...CHAPTER_5_LEVELS].filter((l) => l.kind !== 'simulated');

describe('Capítulos 4 y 5 — Validación obligatoria (C1–C4, D3)', () => {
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

  it('todos los niveles de Capítulos 4 y 5 tienen nota T-SQL y los simulados llevan marca simulated', () => {
    for (const lvl of [...CHAPTER_4_LEVELS, ...CHAPTER_5_LEVELS]) {
      expect(lvl.tsqlNote && lvl.tsqlNote.length > 10, `Falta nota T-SQL en ${lvl.id}`).toBe(true);
      if (lvl.kind === 'simulated') {
        expect(lvl.simulated).toBe(true);
      }
    }
  });
});
