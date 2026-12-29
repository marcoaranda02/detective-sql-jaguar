import { describe, expect, it } from 'vitest';
import { createSqlEngine } from '../../db/engine';
import { compareQueryResults, validateLevelExecution } from '../validator';
import { CHAPTER_6_LEVELS } from './chapter6';
import { buildRealMysqlExportScript, FINAL_EXAM_CASE } from './finalExam';
import { CHAPTER_EXAMS, CONCEPT_VARIANTS } from './mastery';
import { BRIDGE_LEVELS } from './zeroAndBridges';

describe('Puentes P1–P5 y Capítulo 6 (M1–M5) — Validación obligatoria', () => {
  for (const level of [...BRIDGE_LEVELS, ...CHAPTER_6_LEVELS]) {
    it(`Nivel ${level.id} (${level.concept}): solución de referencia aprueba sin error`, async () => {
      const playerEngine = await createSqlEngine({ mode: level.mode });
      const refEngine = await createSqlEngine({ mode: level.mode });

      const playerRes = playerEngine.execute(level.solutionSql!);
      const outcome = validateLevelExecution(level, playerEngine, refEngine, playerRes);
      expect(outcome.ok, outcome.feedback).toBe(true);
    });

    it(`Nivel ${level.id} (${level.concept}): consulta incorrecta es rechazada`, async () => {
      const playerEngine = await createSqlEngine({ mode: level.mode });
      const refEngine = await createSqlEngine({ mode: level.mode });

      const playerRes = playerEngine.execute(level.wrongQueryForTest!);
      const outcome = validateLevelExecution(level, playerEngine, refEngine, playerRes);
      expect(outcome.ok).toBe(false);
    });
  }
});

describe('Ruta de dominio — Variantes por concepto, Exámenes y Examen Final', () => {
  it('todas las variantes por concepto (3 por concepto) se ejecutan sin error y devuelven filas', async () => {
    const engine = await createSqlEngine({ mode: 'readonly' });
    for (const v of CONCEPT_VARIANTS) {
      const res = engine.execute(v.solutionSql);
      expect(res.rows.length, `Variante ${v.id} sin filas`).toBeGreaterThan(0);
    }
  });

  it('todas las preguntas de exámenes por capítulo se ejecutan sin error y devuelven filas', async () => {
    const engine = await createSqlEngine({ mode: 'readonly' });
    for (const qs of Object.values(CHAPTER_EXAMS)) {
      for (const q of qs) {
        const res = engine.execute(q.solutionSql);
        expect(res.rows.length, `Examen ${q.id} sin filas`).toBeGreaterThan(0);
      }
    }
  });

  it('Examen Final (Códice de Obsidiana) tiene solución única verificada y rechaza consulta incorrecta', async () => {
    const examEngine = await createSqlEngine({ seed: FINAL_EXAM_CASE.seedSql, mode: 'readonly' });
    const refEngine = await createSqlEngine({ seed: FINAL_EXAM_CASE.seedSql, mode: 'readonly' });

    const goodRes = examEngine.execute(FINAL_EXAM_CASE.referenceProofSql);
    expect(goodRes.rows.length).toBe(2);
    const names = goodRes.rows.map((r) => String(r[0])).sort();
    expect(names).toEqual(['Mateo Ríos', 'Tomás Vega']);

    const refRes = refEngine.execute(FINAL_EXAM_CASE.referenceProofSql);
    expect(compareQueryResults(goodRes, refRes, false).ok).toBe(true);

    const badRes = examEngine.execute(FINAL_EXAM_CASE.wrongProofSql);
    expect(compareQueryResults(badRes, refRes, false).ok).toBe(false);
  });

  it('el script exportable "Paso a MySQL real" contiene CREATE DATABASE, tablas y retos avanzados', () => {
    const script = buildRealMysqlExportScript();
    expect(script).toContain('CREATE DATABASE IF NOT EXISTS detective_sql_jaguar');
    expect(script).toContain('CREATE PROCEDURE accesos_por_sala');
    expect(script).toContain('GRANT SELECT');
    expect(script).toContain('mysqldump');
  });
});
