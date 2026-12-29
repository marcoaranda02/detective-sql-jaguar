import type { SqlValue } from 'sql.js';
import type { SqlEngine } from '../db/engine';
import type { QueryResult } from '../db/mysql';
import type { LevelDefinition, ValidationOutcome } from './types';

function normalizeCell(val: SqlValue): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') {
    // Avoid -0 and tiny floating point drift
    const rounded = Math.round(val * 1e6) / 1e6;
    return `N:${Object.is(rounded, -0) ? 0 : rounded}`;
  }
  if (val instanceof Uint8Array) {
    return `B:${Array.from(val).join(',')}`;
  }
  return `S:${String(val).trim().toLowerCase()}`;
}

/**
 * Checks whether a SELECT query reads from a table or CTE (`FROM` clause outside strings).
 * Rejects hardcoded literals like `SELECT 4;` or `SELECT 'Elena Cruz';`.
 */
export function hasFromClause(normalizedSql: string): boolean {
  let i = 0;
  const n = normalizedSql.length;
  while (i < n) {
    const ch = normalizedSql[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const q = ch;
      i++;
      while (i < n) {
        if (normalizedSql[i] === q) {
          if (normalizedSql[i + 1] === q) {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(normalizedSql[j])) j++;
      const word = normalizedSql.slice(i, j).toUpperCase();
      if (word === 'FROM') return true;
      i = j;
      continue;
    }
    i++;
  }
  return false;
}

/**
 * Finds a column permutation matching playerRows to refRows,
 * ignoring column names and column order, and optionally ignoring row order.
 */
function rowsMatchWithFreeColumns(
  playerRows: SqlValue[][],
  refRows: SqlValue[][],
  orderMatters: boolean,
): boolean {
  const numRows = refRows.length;
  if (playerRows.length !== numRows) return false;
  if (numRows === 0) return true;

  const numCols = refRows[0].length;
  if (playerRows[0].length !== numCols) return false;

  const normPlayer = playerRows.map((r) => r.map(normalizeCell));
  const normRef = refRows.map((r) => r.map(normalizeCell));

  // Precompute sorted multiset signature for each column to prune impossible permutations
  const colSig = (matrix: string[][], colIdx: number): string =>
    matrix
      .map((r) => r[colIdx])
      .sort()
      .join('\u0001');

  const playerColSigs = Array.from({ length: numCols }, (_, c) => colSig(normPlayer, c));
  const refColSigs = Array.from({ length: numCols }, (_, c) => colSig(normRef, c));

  // Candidate player columns for each reference column
  const candidates: number[][] = refColSigs.map((rSig) => {
    const matches: number[] = [];
    for (let pc = 0; pc < numCols; pc++) {
      if (playerColSigs[pc] === rSig) matches.push(pc);
    }
    return matches;
  });

  if (candidates.some((c) => c.length === 0)) return false;

  const refSortedRowKeys = orderMatters
    ? []
    : normRef.map((r) => r.join('\u0002')).sort();

  const used = new Array<boolean>(numCols).fill(false);
  const perm = new Array<number>(numCols).fill(-1);

  const checkPerm = (): boolean => {
    if (orderMatters) {
      for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < numCols; c++) {
          if (normPlayer[r][perm[c]] !== normRef[r][c]) return false;
        }
      }
      return true;
    }
    const playerRowKeys = normPlayer
      .map((row) => perm.map((pc) => row[pc]).join('\u0002'))
      .sort();
    for (let r = 0; r < numRows; r++) {
      if (playerRowKeys[r] !== refSortedRowKeys[r]) return false;
    }
    return true;
  };

  const dfs = (refCol: number): boolean => {
    if (refCol === numCols) return checkPerm();
    for (const pc of candidates[refCol]) {
      if (used[pc]) continue;
      used[pc] = true;
      perm[refCol] = pc;
      if (dfs(refCol + 1)) return true;
      used[pc] = false;
    }
    return false;
  };

  return dfs(0);
}

/**
 * Compares two query results (player vs reference) ignoring column names and column order,
 * and ignoring row order unless `orderMatters` is true.
 */
export function compareQueryResults(
  playerRes: QueryResult,
  refRes: QueryResult,
  orderMatters = false,
): ValidationOutcome {
  if (playerRes.columns.length !== refRes.columns.length) {
    return {
      ok: false,
      reason: 'columns',
      feedback: `Columnas incorrectas: tu consulta devuelve ${playerRes.columns.length} columna(s), pero se esperan ${refRes.columns.length}.`,
    };
  }

  if (playerRes.rows.length > refRes.rows.length) {
    return {
      ok: false,
      reason: 'extra_rows',
      feedback: `Sobran filas: tu consulta devolvió ${playerRes.rows.length} fila(s), pero se esperan ${refRes.rows.length}. Revisa tus condiciones WHERE o filtros.`,
    };
  }

  if (playerRes.rows.length < refRes.rows.length) {
    return {
      ok: false,
      reason: 'missing_rows',
      feedback: `Faltan filas: tu consulta devolvió ${playerRes.rows.length} fila(s), pero se esperan ${refRes.rows.length}. Revisa si filtraste de más.`,
    };
  }

  if (rowsMatchWithFreeColumns(playerRes.rows, refRes.rows, orderMatters)) {
    return {
      ok: true,
      reason: 'ok',
      feedback: '¡Consulta verificada! Los resultados coinciden con la evidencia del caso.',
    };
  }

  // If orderMatters failed, check if unordered would have matched to give a precise hint!
  if (orderMatters && rowsMatchWithFreeColumns(playerRes.rows, refRes.rows, false)) {
    return {
      ok: false,
      reason: 'order',
      feedback:
        'Las filas son correctas, pero el orden no coincide. Recuerda ordenarlas con ORDER BY.',
    };
  }

  return {
    ok: false,
    reason: 'values',
    feedback:
      'El número de filas y columnas coincide, pero los valores o las columnas elegidas no corresponden al objetivo.',
  };
}

/**
 * Validates a player's execution against a LevelDefinition using a fresh reference engine.
 */
export function validateLevelExecution(
  level: LevelDefinition,
  playerEngine: SqlEngine,
  refEngine: SqlEngine,
  playerResult: QueryResult,
): ValidationOutcome {
  // Check required statements (e.g., START TRANSACTION / ROLLBACK / SAVEPOINT in A4 & A5)
  if (level.requiredStatements && level.requiredStatements.length > 0) {
    for (const req of level.requiredStatements) {
      if (!playerResult.executedStatements.includes(req)) {
        return {
          ok: false,
          reason: 'missing_statement',
          feedback: `Tu script debe incluir la instrucción ${req} para completar este ejercicio.`,
        };
      }
    }
  }

  // 1. Standard SELECT / accusation query levels
  if (level.kind === 'query' || level.kind === 'accusation') {
    if (!hasFromClause(playerResult.normalizedSql)) {
      return {
        ok: false,
        reason: 'hardcoded',
        feedback:
          'No se permiten respuestas escritas a mano sin consultar una tabla (falta la cláusula FROM).',
      };
    }

    if (!level.solutionSql) {
      return { ok: false, reason: 'values', feedback: 'Nivel sin solución de referencia.' };
    }

    refEngine.reset({ prepSql: level.prepSql ?? '', mode: level.mode });
    const refResult = refEngine.execute(level.solutionSql);
    const baseCheck = compareQueryResults(playerResult, refResult, Boolean(level.orderMatters));
    if (!baseCheck.ok) return baseCheck;

    // Optional index usage check (e.g. C3 optimization)
    if (level.expectedExplainMatch && level.mode === 'readwrite') {
      const planRes = playerEngine.executeInternalCheck(
        `EXPLAIN ${playerResult.normalizedSql}`,
      );
      const planText = planRes.rows.map((r) => String(r[1] ?? '')).join(' ');
      if (!planText.toLowerCase().includes(level.expectedExplainMatch.toLowerCase())) {
        return {
          ok: false,
          reason: 'explain_mismatch',
          feedback: `El resultado coincide, pero la consulta no aprovechó el índice esperado (${level.expectedExplainMatch}). Evita envolver la columna en funciones como YEAR(...).`,
        };
      }
    }

    return baseCheck;
  }

  // 2. EXPLAIN level (e.g. C1)
  if (level.kind === 'explain') {
    if (!playerResult.executedStatements.includes('EXPLAIN')) {
      return {
        ok: false,
        reason: 'missing_statement',
        feedback: 'Debes anteponer EXPLAIN a la consulta para inspeccionar el plan de ejecución.',
      };
    }
    const planText = playerResult.rows.map((r) => String(r[1] ?? '')).join(' ');
    if (
      level.expectedExplainMatch &&
      !planText.toLowerCase().includes(level.expectedExplainMatch.toLowerCase())
    ) {
      return {
        ok: false,
        reason: 'explain_mismatch',
        feedback: `El plan obtenido no coincide con el objetivo esperado (${level.expectedExplainMatch}).`,
      };
    }
    return {
      ok: true,
      reason: 'ok',
      feedback: '¡Plan de ejecución analizado correctamente!',
    };
  }

  // 3. State / DML / DDL levels (Chapters 2–5)
  if (level.kind === 'state') {
    if (level.customValidator === 'b2_piezas_constraints') {
      return validateB2PiezasConstraints(playerEngine);
    }

    if (level.customValidator === 'd3_audit_trigger') {
      return validateD3AuditTrigger(playerEngine);
    }

    if (level.explainCheckQuery && level.expectedExplainMatch) {
      const planRes = playerEngine.executeInternalCheck(`EXPLAIN ${level.explainCheckQuery}`);
      const planText = planRes.rows.map((r) => String(r[1] ?? '')).join(' ');
      if (!planText.toLowerCase().includes(level.expectedExplainMatch.toLowerCase())) {
        return {
          ok: false,
          reason: 'explain_mismatch',
          feedback: `El plan de ejecución todavía no usa el índice ${level.expectedExplainMatch}. Verifica el nombre del índice y la columna.`,
        };
      }
      return {
        ok: true,
        reason: 'ok',
        feedback: `¡Excelente! Ahora la consulta utiliza el índice ${level.expectedExplainMatch}.`,
      };
    }

    if (level.checkSql && level.solutionSql) {
      refEngine.reset({ prepSql: level.prepSql ?? '', mode: 'readwrite' });
      refEngine.execute(level.solutionSql);
      const refCheck = refEngine.executeInternalCheck(level.checkSql);
      let playerCheck: QueryResult;
      try {
        playerCheck = playerEngine.executeInternalCheck(level.checkSql);
      } catch {
        return {
          ok: false,
          reason: 'constraint_failed',
          feedback:
            'El estado final de la base no coincide todavía con lo pedido (falta la tabla, vista o columna esperada).',
        };
      }
      return compareQueryResults(playerCheck, refCheck, false);
    }
  }

  return { ok: false, reason: 'values', feedback: 'No se pudo validar el nivel.' };
}

function validateB2PiezasConstraints(engine: SqlEngine): ValidationOutcome {
  // Valid insert must succeed
  try {
    engine.runRawInternal("INSERT INTO piezas (id, nombre, valor, sala_id) VALUES (1, 'Jaguar de Jade', 500000, 4);");
  } catch (err) {
    return {
      ok: false,
      reason: 'constraint_failed',
      feedback: `La inserción válida en «piezas» falló: ${(err as Error).message}`,
    };
  }

  // Invalid: duplicate PK
  let dupBlocked = false;
  try {
    engine.runRawInternal("INSERT INTO piezas (id, nombre, valor, sala_id) VALUES (1, 'Otra', 100, 4);");
  } catch {
    dupBlocked = true;
  }
  if (!dupBlocked) {
    return {
      ok: false,
      reason: 'constraint_failed',
      feedback: 'La columna «id» debe ser PRIMARY KEY (se permitió un id duplicado).',
    };
  }

  // Invalid: NULL nombre
  let nullBlocked = false;
  try {
    engine.runRawInternal('INSERT INTO piezas (id, nombre, valor, sala_id) VALUES (2, NULL, 100, 4);');
  } catch {
    nullBlocked = true;
  }
  if (!nullBlocked) {
    return {
      ok: false,
      reason: 'constraint_failed',
      feedback: 'La columna «nombre» debe ser NOT NULL (se permitió NULL).',
    };
  }

  // Invalid: valor <= 0
  let checkBlocked = false;
  try {
    engine.runRawInternal("INSERT INTO piezas (id, nombre, valor, sala_id) VALUES (3, 'Copa', 0, 4);");
  } catch {
    checkBlocked = true;
  }
  if (!checkBlocked) {
    return {
      ok: false,
      reason: 'constraint_failed',
      feedback: 'Falta la restricción CHECK (valor > 0): se permitió valor = 0.',
    };
  }

  // Invalid: non-existent sala_id (FK)
  let fkBlocked = false;
  try {
    engine.runRawInternal("INSERT INTO piezas (id, nombre, valor, sala_id) VALUES (4, 'Máscara', 200, 999);");
  } catch {
    fkBlocked = true;
  }
  if (!fkBlocked) {
    return {
      ok: false,
      reason: 'constraint_failed',
      feedback: 'Falta la FOREIGN KEY (sala_id) REFERENCES salas(id): se permitió sala_id = 999.',
    };
  }

  return {
    ok: true,
    reason: 'ok',
    feedback:
      '¡Tabla «piezas» validada! Aceptó la pieza válida y bloqueó id duplicado, nombre NULL, valor <= 0 y sala inexistente.',
  };
}

function validateD3AuditTrigger(engine: SqlEngine): ValidationOutcome {
  try {
    engine.runRawInternal('UPDATE empleados SET salario = 36000 WHERE id = 5;');
    const res = engine.executeInternalCheck(
      'SELECT empleado_id, salario_anterior, salario_nuevo FROM auditoria_salarios;',
    );
    if (
      res.rows.length === 1 &&
      Number(res.rows[0][0]) === 5 &&
      Number(res.rows[0][1]) === 34000 &&
      Number(res.rows[0][2]) === 36000
    ) {
      return {
        ok: true,
        reason: 'ok',
        feedback:
          '¡Disparador verificado! Al actualizar un salario, registró automáticamente el cambio en auditoria_salarios.',
      };
    }
    return {
      ok: false,
      reason: 'constraint_failed',
      feedback:
        'El disparador no registró los valores esperados (empleado_id=5, salario_anterior=34000, salario_nuevo=36000) en auditoria_salarios.',
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'constraint_failed',
      feedback: `Error al probar el disparador: ${(err as Error).message}`,
    };
  }
}
