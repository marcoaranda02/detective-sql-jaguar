import { beforeEach, describe, expect, it } from 'vitest';
import { createSqlEngine, type SqlEngine } from './engine';
import { MAX_VISIBLE_ROWS, MySqlCompatError, rewriteIntegerDivision } from './mysql';

describe('Capa de compatibilidad MySQL (src/db/mysql.ts)', () => {
  let engine: SqlEngine;

  beforeEach(async () => {
    engine = await createSqlEngine({ mode: 'readonly' });
  });

  it('carga exactamente las 5 tablas y registros de seed.sql', () => {
    const tables = engine.execute('SHOW TABLES;');
    expect(tables.rows.map((r) => r[0])).toEqual([
      'accesos',
      'depositos',
      'empleados',
      'llamadas',
      'salas',
    ]);

    expect(engine.execute('SELECT COUNT(*) FROM empleados;').rows[0][0]).toBe(8);
    expect(engine.execute('SELECT COUNT(*) FROM salas;').rows[0][0]).toBe(5);
    expect(engine.execute('SELECT COUNT(*) FROM accesos;').rows[0][0]).toBe(10);
    expect(engine.execute('SELECT COUNT(*) FROM llamadas;').rows[0][0]).toBe(6);
    expect(engine.execute('SELECT COUNT(*) FROM depositos;').rows[0][0]).toBe(6);
  });

  it('traduce SHOW TABLES y DESCRIBE / DESC tabla', () => {
    const desc = engine.execute('DESCRIBE empleados;');
    expect(desc.columns).toEqual(['Field', 'Type', 'Null', 'Key', 'Default']);
    expect(desc.rows.map((r) => r[0])).toEqual([
      'id',
      'nombre',
      'puesto',
      'salario',
      'estatura_cm',
    ]);

    const descShort = engine.execute('DESC `salas`;');
    expect(descShort.rows.map((r) => r[0])).toEqual(['id', 'nombre', 'piso']);

    expect(() => engine.execute('DESCRIBE inexistente;')).toThrowError(MySqlCompatError);
  });

  it('registra funciones MySQL: CONCAT, IF, YEAR, MONTH, DAY, HOUR, DATEDIFF, NOW, CHAR_LENGTH', () => {
    expect(
      engine.execute("SELECT CONCAT('Elena', ' ', 'Cruz'), CONCAT('a', NULL);").rows[0],
    ).toEqual(['Elena Cruz', null]);

    expect(
      engine.execute("SELECT IF(10 > 5, 'alto', 'bajo'), IF(0, 'si', 'no');").rows[0],
    ).toEqual(['alto', 'no']);

    expect(
      engine.execute(
        "SELECT YEAR('2026-03-14 22:17:00'), MONTH('2026-03-14 22:17:00'), DAY('2026-03-14 22:17:00'), HOUR('2026-03-14 22:17:00');",
      ).rows[0],
    ).toEqual([2026, 3, 14, 22]);

    expect(
      engine.execute("SELECT DATEDIFF('2026-03-16', '2026-03-14'), DATEDIFF('2026-03-10', '2026-03-14');")
        .rows[0],
    ).toEqual([2, -4]);

    const nowVal = String(engine.execute('SELECT NOW();').rows[0][0]);
    expect(nowVal).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    expect(
      engine.execute("SELECT CHAR_LENGTH('Bóveda'), CHAR_LENGTH(NULL);").rows[0],
    ).toEqual([6, null]);
  });

  it('compara columnas de texto sin distinguir mayúsculas (COLLATE NOCASE)', () => {
    const res = engine.execute("SELECT id FROM salas WHERE nombre = 'bóveda';");
    expect(res.rows).toEqual([[4]]);

    const emp = engine.execute("SELECT nombre FROM empleados WHERE puesto = 'curadora';");
    expect(emp.rows).toEqual([['Elena Cruz']]);
  });

  it('devuelve decimales al dividir enteros con `/` como en MySQL y respeta cadenas', () => {
    expect(engine.execute('SELECT 5 / 2;').rows[0][0]).toBe(2.5);
    expect(engine.execute('SELECT (1 + 5) / 2;').rows[0][0]).toBe(3);
    expect(engine.execute('SELECT 10 / 2 / 4;').rows[0][0]).toBe(1.25);
    expect(engine.execute('SELECT 10 / 0;').rows[0][0]).toBeNull();
    expect(engine.execute("SELECT '2026/03/14' AS fecha;").rows[0][0]).toBe('2026/03/14');
    expect(rewriteIntegerDivision("SELECT 'a/b', 5/2 -- 1/2")).toBe("SELECT 'a/b', 5 * 1.0 / 2 -- 1/2");
  });

  it('rechaza sintaxis exclusiva de SQLite (PRAGMA, ATTACH, VACUUM)', () => {
    expect(() => engine.execute('PRAGMA table_info(empleados);')).toThrowError(/SQLite/i);
    expect(() => engine.execute("ATTACH DATABASE ':memory:' AS aux;")).toThrowError(/SQLite/i);
    expect(() => engine.execute('VACUUM;')).toThrowError(/SQLite/i);
  });

  it('en modo readonly solo permite SELECT, SHOW y DESCRIBE', () => {
    expect(() => engine.execute("INSERT INTO salas VALUES (6,'Almacén',0);")).toThrowError(
      /no está permitida/i,
    );
    expect(() => engine.execute("UPDATE empleados SET puesto='X' WHERE id=1;")).toThrowError(
      /no está permitida/i,
    );
    expect(() => engine.execute('DELETE FROM salas WHERE id=1;')).toThrowError(
      /no está permitida/i,
    );
  });

  it('limita el resultado visible a máximo 200 filas', () => {
    const res = engine.execute(
      'WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 250) SELECT n FROM seq;',
    );
    expect(res.rows.length).toBe(MAX_VISIBLE_ROWS);
    expect(res.totalRows).toBe(250);
    expect(res.truncated).toBe(true);
  });

  it('traduce errores comunes al español con pista útil', () => {
    try {
      engine.execute('SELECT * FROM tabla_falsa;');
      expect.fail('Debió lanzar error');
    } catch (err) {
      expect(err).toBeInstanceOf(MySqlCompatError);
      expect((err as MySqlCompatError).message).toMatch(/no existe/i);
      expect((err as MySqlCompatError).hint).toMatch(/SHOW TABLES/i);
    }

    try {
      engine.execute('SELECT columna_falsa FROM empleados;');
      expect.fail('Debió lanzar error');
    } catch (err) {
      expect(err).toBeInstanceOf(MySqlCompatError);
      expect((err as MySqlCompatError).message).toMatch(/columna/i);
      expect((err as MySqlCompatError).hint).toMatch(/DESCRIBE|comillas/i);
    }

    try {
      engine.execute("SELECT * FROM empleados WHERE nombre = 'Ana;");
      expect.fail('Debió lanzar error');
    } catch (err) {
      expect(err).toBeInstanceOf(MySqlCompatError);
      expect((err as MySqlCompatError).message).toMatch(/comillas|sintaxis/i);
    }
  });

  it('en modo readwrite soporta DML, transacciones, SAVEPOINT, EXPLAIN y bloquea UPDATE/DELETE sin WHERE', async () => {
    const rw = await createSqlEngine({ mode: 'readwrite' });

    expect(() => rw.execute("UPDATE empleados SET puesto = 'X';")).toThrowError(/WHERE/i);
    expect(() => rw.execute('DELETE FROM llamadas;')).toThrowError(/WHERE/i);

    rw.execute("START TRANSACTION; DELETE FROM llamadas WHERE origen_id = 5; ROLLBACK;");
    expect(rw.execute('SELECT COUNT(*) FROM llamadas;').rows[0][0]).toBe(6);

    rw.execute(
      "START TRANSACTION; UPDATE empleados SET puesto = 'Suspendido' WHERE id = 6; SAVEPOINT p1; DELETE FROM llamadas WHERE origen_id = 6; ROLLBACK TO SAVEPOINT p1; COMMIT;",
    );
    expect(
      rw.execute('SELECT puesto, (SELECT COUNT(*) FROM llamadas) FROM empleados WHERE id = 6;')
        .rows[0],
    ).toEqual(['Suspendido', 6]);

    const exp = rw.execute('EXPLAIN SELECT * FROM accesos WHERE empleado_id = 5;');
    expect(exp.columns).toEqual(['Paso', 'Plan', 'Explicación']);
    expect(exp.explainNotes?.[0]).toMatch(/Recorrido completo/i);
  });
});
