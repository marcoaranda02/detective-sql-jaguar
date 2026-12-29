import type { Database, SqlValue } from 'sql.js';

export type DbMode = 'readonly' | 'readwrite';

export const MAX_VISIBLE_ROWS = 200;

export interface QueryResult {
  columns: string[];
  rows: SqlValue[][];
  totalRows: number;
  truncated: boolean;
  /** Statement types executed in order (normalized uppercase keywords). */
  executedStatements: string[];
  /** Raw SQL statements executed (after stripping comments). */
  normalizedSql: string;
  /** Optional Spanish explanation when EXPLAIN is run. */
  explainNotes?: string[];
  /** Notice message for non-SELECT statements (INSERT, UPDATE, etc.). */
  notice?: string;
}

export class MySqlCompatError extends Error {
  public readonly hint: string;
  public readonly originalMessage: string;

  constructor(message: string, hint: string, originalMessage = message) {
    super(message);
    this.name = 'MySqlCompatError';
    this.hint = hint;
    this.originalMessage = originalMessage;
  }
}

/**
 * Registers MySQL-compatible scalar functions on a sql.js Database instance.
 */
export function registerMySqlFunctions(db: Database): void {
  const mysqlConcat = (...args: SqlValue[]): SqlValue => {
    for (const arg of args) {
      if (arg === null || arg === undefined) return null;
    }
    return args.map((a) => String(a)).join('');
  };
  // sql.js uses func.length as SQLite nArg; register explicit arities 1..8 to override built-in concat
  db.create_function('CONCAT', (a: SqlValue) => mysqlConcat(a));
  db.create_function('CONCAT', (a: SqlValue, b: SqlValue) => mysqlConcat(a, b));
  db.create_function('CONCAT', (a: SqlValue, b: SqlValue, c: SqlValue) => mysqlConcat(a, b, c));
  db.create_function('CONCAT', (a: SqlValue, b: SqlValue, c: SqlValue, d: SqlValue) =>
    mysqlConcat(a, b, c, d),
  );
  db.create_function(
    'CONCAT',
    (a: SqlValue, b: SqlValue, c: SqlValue, d: SqlValue, e: SqlValue) =>
      mysqlConcat(a, b, c, d, e),
  );
  db.create_function(
    'CONCAT',
    (a: SqlValue, b: SqlValue, c: SqlValue, d: SqlValue, e: SqlValue, f: SqlValue) =>
      mysqlConcat(a, b, c, d, e, f),
  );
  db.create_function(
    'CONCAT',
    (a: SqlValue, b: SqlValue, c: SqlValue, d: SqlValue, e: SqlValue, f: SqlValue, g: SqlValue) =>
      mysqlConcat(a, b, c, d, e, f, g),
  );
  db.create_function(
    'CONCAT',
    (
      a: SqlValue,
      b: SqlValue,
      c: SqlValue,
      d: SqlValue,
      e: SqlValue,
      f: SqlValue,
      g: SqlValue,
      h: SqlValue,
    ) => mysqlConcat(a, b, c, d, e, f, g, h),
  );

  db.create_function('IF', (cond: SqlValue, truthy: SqlValue, falsy: SqlValue): SqlValue => {
    const isTrue =
      cond !== null &&
      cond !== undefined &&
      cond !== 0 &&
      cond !== '0' &&
      cond !== '';
    return isTrue ? truthy : falsy;
  });

  db.create_function('YEAR', (val: SqlValue): SqlValue => {
    const d = parseSqlDate(val);
    return d ? d.year : null;
  });

  db.create_function('MONTH', (val: SqlValue): SqlValue => {
    const d = parseSqlDate(val);
    return d ? d.month : null;
  });

  db.create_function('DAY', (val: SqlValue): SqlValue => {
    const d = parseSqlDate(val);
    return d ? d.day : null;
  });

  db.create_function('HOUR', (val: SqlValue): SqlValue => {
    const d = parseSqlDate(val);
    return d ? d.hour : null;
  });

  db.create_function('DATEDIFF', (a: SqlValue, b: SqlValue): SqlValue => {
    const da = parseSqlDate(a);
    const dbDate = parseSqlDate(b);
    if (!da || !dbDate) return null;
    const utcA = Date.UTC(da.year, da.month - 1, da.day);
    const utcB = Date.UTC(dbDate.year, dbDate.month - 1, dbDate.day);
    return Math.round((utcA - utcB) / 86_400_000);
  });

  db.create_function('NOW', (): SqlValue => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  });

  db.create_function('CHAR_LENGTH', (val: SqlValue): SqlValue => {
    if (val === null || val === undefined) return null;
    return Array.from(String(val)).length;
  });
}

interface ParsedDate {
  year: number;
  month: number;
  day: number;
  hour: number;
}

function parseSqlDate(val: SqlValue): ParsedDate | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2})(?::(\d{2})(?::(\d{2}))?)?)?/.exec(s);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = m[4] !== undefined ? Number(m[4]) : 0;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23) {
    return null;
  }
  return { year, month, day, hour };
}

/**
 * Strips SQL comments (-- ... and /* ... *\/) while preserving string literals and identifiers.
 */
export function stripSqlComments(sql: string): string {
  let out = '';
  let i = 0;
  const n = sql.length;

  while (i < n) {
    const ch = sql[i];
    const next = i + 1 < n ? sql[i + 1] : '';

    // Single-quoted string
    if (ch === "'") {
      out += ch;
      i++;
      while (i < n) {
        if (sql[i] === "'" && sql[i + 1] === "'") {
          out += "''";
          i += 2;
        } else if (sql[i] === '\\' && i + 1 < n) {
          out += sql[i] + sql[i + 1];
          i += 2;
        } else {
          out += sql[i];
          if (sql[i] === "'") {
            i++;
            break;
          }
          i++;
        }
      }
      continue;
    }

    // Double-quoted identifier/string or backtick identifier
    if (ch === '"' || ch === '`') {
      const quote = ch;
      out += ch;
      i++;
      while (i < n) {
        out += sql[i];
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) {
            out += sql[i + 1];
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

    // Line comment --
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < n && sql[i] !== '\n') i++;
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
      if (i < n) i += 2;
      out += ' ';
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Rewrites binary `/` outside strings, identifiers, and comments to `* 1.0 /`
 * so integer division returns decimals as in MySQL (e.g., 5 / 2 => 2.5).
 */
export function rewriteIntegerDivision(sql: string): string {
  let out = '';
  let i = 0;
  const n = sql.length;

  while (i < n) {
    const ch = sql[i];
    const next = i + 1 < n ? sql[i + 1] : '';

    if (ch === "'") {
      out += ch;
      i++;
      while (i < n) {
        if (sql[i] === "'" && sql[i + 1] === "'") {
          out += "''";
          i += 2;
        } else if (sql[i] === '\\' && i + 1 < n) {
          out += sql[i] + sql[i + 1];
          i += 2;
        } else {
          out += sql[i];
          if (sql[i] === "'") {
            i++;
            break;
          }
          i++;
        }
      }
      continue;
    }

    if (ch === '"' || ch === '`') {
      const quote = ch;
      out += ch;
      i++;
      while (i < n) {
        out += sql[i];
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) {
            out += sql[i + 1];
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

    if (ch === '-' && next === '-') {
      while (i < n && sql[i] !== '\n') {
        out += sql[i];
        i++;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      out += '/*';
      i += 2;
      while (i < n && !(sql[i] === '*' && sql[i + 1] === '/')) {
        out += sql[i];
        i++;
      }
      if (i < n) {
        out += '*/';
        i += 2;
      }
      continue;
    }

    if (ch === '/') {
      out += ' * 1.0 / ';
      i++;
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Splits a SQL script into individual statements by `;` outside strings,
 * comments, and CREATE TRIGGER ... BEGIN ... END blocks.
 */
export function splitStatements(sql: string): string[] {
  const cleaned = stripSqlComments(sql);
  const statements: string[] = [];
  let current = '';
  let i = 0;
  const n = cleaned.length;
  let inTriggerBlock = false;

  while (i < n) {
    const ch = cleaned[i];

    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      current += ch;
      i++;
      while (i < n) {
        current += cleaned[i];
        if (cleaned[i] === quote) {
          if (cleaned[i + 1] === quote) {
            current += cleaned[i + 1];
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

    // Track CREATE TRIGGER ... BEGIN ... END;
    if (!inTriggerBlock && /\bCREATE\s+TRIGGER\b/i.test(current)) {
      if (/\bBEGIN\s*$/i.test(current + ch)) {
        inTriggerBlock = true;
      }
    }

    if (inTriggerBlock && /\bEND\s*$/i.test(current) && ch === ';') {
      inTriggerBlock = false;
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      i++;
      continue;
    }

    if (ch === ';' && !inTriggerBlock) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      i++;
      continue;
    }

    current += ch;
    i++;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

const SQLITE_EXCLUSIVE_RE = /^\s*(PRAGMA|ATTACH|DETACH|VACUUM|REINDEX)\b/i;

function hasTopLevelWhere(stmt: string): boolean {
  let depth = 0;
  let i = 0;
  const n = stmt.length;

  while (i < n) {
    const ch = stmt[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i++;
      while (i < n) {
        if (stmt[i] === quote) {
          if (stmt[i + 1] === quote) {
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
    if (ch === '(') {
      depth++;
      i++;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      i++;
      continue;
    }
    if (depth === 0 && /[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(stmt[j])) j++;
      const word = stmt.slice(i, j).toUpperCase();
      if (word === 'WHERE') return true;
      i = j;
      continue;
    }
    i++;
  }

  return false;
}

function getLeadingKeyword(stmt: string): string {
  const m = /^\s*([A-Za-z_]+)/.exec(stmt);
  return m ? m[1].toUpperCase() : '';
}

function explainPlanRowToSpanish(detail: string): string {
  if (/SCAN\s+(\S+)/i.test(detail)) {
    const m = /SCAN\s+(\S+)/i.exec(detail);
    return `Recorrido completo de la tabla «${m?.[1] ?? ''}» (lee todas las filas, más lento en tablas grandes).`;
  }
  if (/SEARCH\s+(\S+)\s+USING\s+(?:COVERING\s+)?INDEX\s+(\S+)/i.test(detail)) {
    const m = /SEARCH\s+(\S+)\s+USING\s+(?:COVERING\s+)?INDEX\s+(\S+)/i.exec(detail);
    return `Búsqueda eficiente en «${m?.[1] ?? ''}» usando el índice «${m?.[2] ?? ''}».`;
  }
  if (/SEARCH\s+(\S+)\s+USING\s+INTEGER\s+PRIMARY\s+KEY/i.test(detail)) {
    const m = /SEARCH\s+(\S+)\s+USING\s+INTEGER\s+PRIMARY\s+KEY/i.exec(detail);
    return `Búsqueda directa en «${m?.[1] ?? ''}» por su clave primaria.`;
  }
  if (/USE\s+TEMP\s+B-TREE/i.test(detail)) {
    return 'Ordenamiento o agrupación temporal en memoria (B-Tree temporal).';
  }
  return detail;
}

/**
 * Translates SQLite error messages into clear Spanish with an actionable hint.
 */
export function translateSqliteError(rawMessage: string): MySqlCompatError {
  const msg = rawMessage || 'Error desconocido al ejecutar SQL.';

  const noTable = /no such table:\s*(.+)/i.exec(msg);
  if (noTable) {
    const tbl = noTable[1].trim();
    return new MySqlCompatError(
      `La tabla «${tbl}» no existe.`,
      'Ejecuta SHOW TABLES; para ver los nombres exactos de las tablas disponibles.',
      msg,
    );
  }

  const noCol = /no such column:\s*(.+)/i.exec(msg);
  if (noCol) {
    const col = noCol[1].trim();
    return new MySqlCompatError(
      `La columna «${col}» no existe.`,
      `Usa DESCRIBE tabla; para revisar las columnas, o si «${col}» es un texto enciérralo entre comillas simples ('${col}').`,
      msg,
    );
  }

  const ambig = /ambiguous column name:\s*(.+)/i.exec(msg);
  if (ambig) {
    const col = ambig[1].trim();
    return new MySqlCompatError(
      `La columna «${col}» es ambigua porque existe en más de una tabla.`,
      `Especifica el alias o nombre de tabla delante, por ejemplo e.${col}.`,
      msg,
    );
  }

  if (/unrecognized token|unterminated/i.test(msg)) {
    return new MySqlCompatError(
      'Hay comillas sin cerrar o un símbolo no válido en la consulta.',
      "Revisa que todos los textos usen comillas simples ('...') abiertas y cerradas correctamente.",
      msg,
    );
  }

  const nearSyntax = /near\s+"([^"]+)":\s*syntax error/i.exec(msg);
  if (nearSyntax) {
    return new MySqlCompatError(
      `Error de sintaxis cerca de «${nearSyntax[1]}».`,
      'Revisa el orden de las cláusulas (SELECT ... FROM ... WHERE ... GROUP BY ... HAVING ... ORDER BY ...), las comas y los paréntesis.',
      msg,
    );
  }

  if (/syntax error/i.test(msg)) {
    return new MySqlCompatError(
      'Error de sintaxis en la consulta SQL.',
      'Revisa palabras clave, comas, comillas y punto y coma.',
      msg,
    );
  }

  if (/UNIQUE constraint failed|PRIMARY KEY constraint failed/i.test(msg)) {
    return new MySqlCompatError(
      'Ya existe un registro con esa clave primaria o valor único.',
      'Verifica el id o columna única antes de insertar.',
      msg,
    );
  }

  const notNull = /NOT NULL constraint failed:\s*(.+)/i.exec(msg);
  if (notNull) {
    return new MySqlCompatError(
      `La columna «${notNull[1].trim()}» es obligatoria (NOT NULL).`,
      'Proporciona un valor distinto de NULL para esa columna.',
      msg,
    );
  }

  if (/CHECK constraint failed/i.test(msg)) {
    return new MySqlCompatError(
      'Un valor incumple la restricción CHECK de la tabla.',
      'Comprueba que los valores cumplan las condiciones definidas (por ejemplo, valor > 0).',
      msg,
    );
  }

  if (/FOREIGN KEY constraint failed/i.test(msg)) {
    return new MySqlCompatError(
      'Error de clave foránea: el registro referenciado no existe.',
      'Asegúrate de que el id referenciado exista en la tabla padre.',
      msg,
    );
  }

  if (/misuse of aggregate/i.test(msg)) {
    return new MySqlCompatError(
      'Uso incorrecto de una función de agregación (SUM, COUNT, MIN, MAX, AVG).',
      'Para filtrar resultados agregados usa HAVING después de GROUP BY, no WHERE.',
      msg,
    );
  }

  const noFunc = /no such function:\s*(.+)/i.exec(msg);
  if (noFunc) {
    return new MySqlCompatError(
      `La función «${noFunc[1].trim()}» no está disponible en esta simulación.`,
      'Funciones MySQL registradas: CONCAT, IF, YEAR, MONTH, DAY, HOUR, DATEDIFF, NOW, CHAR_LENGTH (además de SUM, COUNT, AVG, MIN, MAX, RANK, LAG).',
      msg,
    );
  }

  return new MySqlCompatError(
    `Error al ejecutar la consulta: ${msg}`,
    'Revisa la sintaxis y los nombres de tablas y columnas con SHOW TABLES; y DESCRIBE tabla;.',
    msg,
  );
}

/**
 * Executes a MySQL-style query or script on a sql.js Database with compatibility
 * translations, mode enforcement, and Spanish error messages.
 */
export function executeMySqlQuery(
  db: Database,
  rawSql: string,
  mode: DbMode = 'readonly',
): QueryResult {
  const statements = splitStatements(rawSql);
  if (statements.length === 0) {
    throw new MySqlCompatError(
      'No escribiste ninguna consulta SQL.',
      'Escribe una consulta como SELECT * FROM empleados; y pulsa Ejecutar (o Ctrl/Cmd+Enter).',
    );
  }

  const executedStatements: string[] = [];
  let lastColumns: string[] = [];
  let lastRows: SqlValue[][] = [];
  let explainNotes: string[] | undefined;
  let notice: string | undefined;

  for (const stmt of statements) {
    if (SQLITE_EXCLUSIVE_RE.test(stmt)) {
      const kw = getLeadingKeyword(stmt);
      throw new MySqlCompatError(
        `La instrucción «${kw}» es exclusiva de SQLite y no está permitida.`,
        'Usa sintaxis MySQL estándar (por ejemplo SHOW TABLES; o DESCRIBE tabla;).',
      );
    }

    // 1. SHOW TABLES
    if (/^\s*SHOW\s+TABLES\s*$/i.test(stmt)) {
      executedStatements.push('SHOW');
      const res = db.exec(
        "SELECT name AS Tables_in_museo FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY name;",
      );
      lastColumns = res[0]?.columns ?? ['Tables_in_museo'];
      lastRows = res[0]?.values ?? [];
      continue;
    }

    // 2. DESCRIBE / DESC tabla
    const descMatch = /^\s*(?:DESCRIBE|DESC)\s+`?([A-Za-z_][A-Za-z0-9_]*)`?\s*$/i.exec(stmt);
    if (descMatch) {
      executedStatements.push('DESCRIBE');
      const tableName = descMatch[1];
      const exists = db.exec(
        `SELECT name FROM sqlite_master WHERE type IN ('table','view') AND lower(name) = lower('${tableName.replace(/'/g, "''")}');`,
      );
      if (!exists[0] || exists[0].values.length === 0) {
        throw new MySqlCompatError(
          `La tabla «${tableName}» no existe.`,
          'Ejecuta SHOW TABLES; para ver las tablas disponibles.',
        );
      }
      const realName = String(exists[0].values[0][0]);
      const info = db.exec(`PRAGMA table_info("${realName.replace(/"/g, '""')}");`);
      lastColumns = ['Field', 'Type', 'Null', 'Key', 'Default'];
      lastRows = (info[0]?.values ?? []).map((row) => [
        row[1],
        row[2] || 'TEXT',
        row[3] === 1 ? 'NO' : 'YES',
        row[5] ? 'PRI' : '',
        row[4] ?? null,
      ]);
      continue;
    }

    const keyword = getLeadingKeyword(stmt);

    // Enforce mode permissions
    if (mode === 'readonly') {
      const allowedReadonly = new Set(['SELECT', 'WITH']);
      if (!allowedReadonly.has(keyword)) {
        throw new MySqlCompatError(
          `La instrucción «${keyword || stmt.slice(0, 15)}» no está permitida en este capítulo.`,
          'En este capítulo solo se permiten consultas de lectura: SELECT, SHOW TABLES y DESCRIBE.',
        );
      }
    } else {
      const allowedReadWrite = new Set([
        'SELECT',
        'WITH',
        'INSERT',
        'UPDATE',
        'DELETE',
        'CREATE',
        'ALTER',
        'DROP',
        'START',
        'BEGIN',
        'COMMIT',
        'ROLLBACK',
        'SAVEPOINT',
        'RELEASE',
        'EXPLAIN',
      ]);
      if (!allowedReadWrite.has(keyword)) {
        throw new MySqlCompatError(
          `La instrucción «${keyword || stmt.slice(0, 15)}» no está permitida.`,
          'Instrucciones permitidas: SELECT, SHOW, DESCRIBE, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, START TRANSACTION, COMMIT, ROLLBACK, SAVEPOINT y EXPLAIN.',
        );
      }
    }

    // Safety check: block UPDATE / DELETE without WHERE in readwrite mode
    if ((keyword === 'UPDATE' || keyword === 'DELETE') && !hasTopLevelWhere(stmt)) {
      throw new MySqlCompatError(
        `Por seguridad, ${keyword} sin cláusula WHERE está bloqueado.`,
        `Agrega una condición WHERE para limitar qué filas deseas modificar o borrar (por ejemplo WHERE id = ...).`,
      );
    }

    // 3. START TRANSACTION -> BEGIN
    if (/^\s*START\s+TRANSACTION\s*$/i.test(stmt)) {
      executedStatements.push('START TRANSACTION');
      try {
        db.run('BEGIN;');
      } catch (err) {
        throw translateSqliteError((err as Error).message);
      }
      notice = 'Transacción iniciada.';
      continue;
    }

    // 4. ROLLBACK TO [SAVEPOINT] name
    const rbToMatch = /^\s*ROLLBACK\s+TO\s+(?:SAVEPOINT\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*$/i.exec(stmt);
    if (rbToMatch) {
      executedStatements.push('ROLLBACK TO SAVEPOINT');
      try {
        db.run(`ROLLBACK TO SAVEPOINT ${rbToMatch[1]};`);
      } catch (err) {
        throw translateSqliteError((err as Error).message);
      }
      notice = `Cambios revertidos al punto de guardado «${rbToMatch[1]}».`;
      continue;
    }

    // 5. EXPLAIN -> EXPLAIN QUERY PLAN + Spanish explanation
    if (keyword === 'EXPLAIN') {
      if (/^\s*EXPLAIN\s+QUERY\s+PLAN\b/i.test(stmt)) {
        throw new MySqlCompatError(
          'Usa la sintaxis MySQL «EXPLAIN SELECT ...» en lugar de «EXPLAIN QUERY PLAN».',
          'En MySQL basta con anteponer EXPLAIN a tu consulta SELECT.',
        );
      }
      const inner = stmt.replace(/^\s*EXPLAIN\s+/i, '');
      const rewrittenInner = rewriteIntegerDivision(inner);
      executedStatements.push('EXPLAIN');
      try {
        const res = db.exec(`EXPLAIN QUERY PLAN ${rewrittenInner};`);
        const rows = res[0]?.values ?? [];
        const notes: string[] = [];
        lastColumns = ['Paso', 'Plan', 'Explicación'];
        lastRows = rows.map((row, idx) => {
          const detail = String(row[3] ?? row[row.length - 1] ?? '');
          const es = explainPlanRowToSpanish(detail);
          notes.push(es);
          return [idx + 1, detail, es];
        });
        explainNotes = notes;
      } catch (err) {
        throw translateSqliteError((err as Error).message);
      }
      continue;
    }

    // 6. Standard SQL statement (rewrite `/` for SELECT/WITH/CREATE VIEW/INSERT..SELECT)
    const shouldRewriteDiv = keyword === 'SELECT' || keyword === 'WITH' || keyword === 'UPDATE' || keyword === 'INSERT';
    const sqlToRun = shouldRewriteDiv ? rewriteIntegerDivision(stmt) : stmt;
    executedStatements.push(keyword);

    try {
      const res = db.exec(`${sqlToRun};`);
      if (res.length > 0) {
        lastColumns = res[res.length - 1].columns;
        lastRows = res[res.length - 1].values;
      } else {
        notice = getActionNotice(keyword);
      }
    } catch (err) {
      throw translateSqliteError((err as Error).message);
    }
  }

  const totalRows = lastRows.length;
  const truncated = totalRows > MAX_VISIBLE_ROWS;
  const visibleRows = truncated ? lastRows.slice(0, MAX_VISIBLE_ROWS) : lastRows;

  return {
    columns: lastColumns,
    rows: visibleRows,
    totalRows,
    truncated,
    executedStatements,
    normalizedSql: statements.join('; '),
    explainNotes,
    notice,
  };
}

function getActionNotice(keyword: string): string {
  switch (keyword) {
    case 'INSERT':
      return 'Registro(s) insertado(s) correctamente.';
    case 'UPDATE':
      return 'Registro(s) actualizado(s) correctamente.';
    case 'DELETE':
      return 'Registro(s) eliminado(s) correctamente.';
    case 'CREATE':
      return 'Objeto creado correctamente.';
    case 'ALTER':
      return 'Estructura de tabla modificada correctamente.';
    case 'DROP':
      return 'Objeto eliminado correctamente.';
    case 'COMMIT':
      return 'Transacción confirmada (COMMIT).';
    case 'ROLLBACK':
      return 'Transacción revertida (ROLLBACK).';
    case 'SAVEPOINT':
      return 'Punto de guardado (SAVEPOINT) creado.';
    default:
      return 'Instrucción ejecutada correctamente.';
  }
}
