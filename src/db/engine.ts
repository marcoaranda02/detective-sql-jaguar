import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import seedSql from './seed.sql?raw';
import { executeMySqlQuery, registerMySqlFunctions, type DbMode, type QueryResult } from './mysql';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

/**
 * Loads sql.js WASM binary served from `/sql-wasm.wasm` in the browser,
 * or directly from node_modules when running in Vitest (Node).
 */
export async function loadSqlJs(wasmUrl = '/sql-wasm.wasm'): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    const isNode = typeof window === 'undefined';
    sqlJsPromise = initSqlJs(
      isNode
        ? undefined
        : {
            locateFile: () => wasmUrl,
          },
    );
  }
  return sqlJsPromise;
}

export class SqlEngine {
  private SQL: SqlJsStatic;
  private db: Database;
  private baseSeed: string;
  private prepSql: string;
  private mode: DbMode;

  constructor(SQL: SqlJsStatic, baseSeed = seedSql, prepSql = '', mode: DbMode = 'readonly') {
    this.SQL = SQL;
    this.baseSeed = baseSeed;
    this.prepSql = prepSql;
    this.mode = mode;
    this.db = this.createFreshDb();
  }

  private createFreshDb(): Database {
    const db = new this.SQL.Database();
    db.run('PRAGMA foreign_keys = ON;');
    registerMySqlFunctions(db);
    db.run(this.baseSeed);
    if (this.prepSql.trim()) {
      db.run(this.prepSql);
    }
    return db;
  }

  public getMode(): DbMode {
    return this.mode;
  }

  public reset(options?: { seed?: string; prepSql?: string; mode?: DbMode }): void {
    if (options?.seed !== undefined) this.baseSeed = options.seed;
    if (options?.prepSql !== undefined) this.prepSql = options.prepSql;
    if (options?.mode !== undefined) this.mode = options.mode;
    try {
      this.db.close();
    } catch {
      // Ignore already-closed db
    }
    this.db = this.createFreshDb();
  }

  public execute(sql: string): QueryResult {
    try {
      return executeMySqlQuery(this.db, sql, this.mode);
    } catch (err) {
      // If a multi-statement script failed mid-transaction, clean up or reset safely
      try {
        this.db.run('ROLLBACK;');
      } catch {
        // Not inside a transaction
      }
      // Verify DB is still healthy; if corrupted, reset automatically
      try {
        this.db.exec('SELECT 1;');
      } catch {
        this.reset();
      }
      throw err;
    }
  }

  /**
   * Executes a trusted internal SQL query (e.g., level validation check)
   * directly on the current database state without readonly restrictions.
   */
  public executeInternalCheck(sql: string): QueryResult {
    return executeMySqlQuery(this.db, sql, 'readwrite');
  }

  /**
   * Runs raw SQLite statements internally (for validation harness such as B2 constraint tests).
   */
  public runRawInternal(sql: string): void {
    this.db.run(sql);
  }

  public getDatabase(): Database {
    return this.db;
  }

  public close(): void {
    try {
      this.db.close();
    } catch {
      // Ignore
    }
  }
}

export async function createSqlEngine(options?: {
  seed?: string;
  prepSql?: string;
  mode?: DbMode;
  wasmUrl?: string;
}): Promise<SqlEngine> {
  const SQL = await loadSqlJs(options?.wasmUrl);
  return new SqlEngine(SQL, options?.seed ?? seedSql, options?.prepSql ?? '', options?.mode ?? 'readonly');
}
