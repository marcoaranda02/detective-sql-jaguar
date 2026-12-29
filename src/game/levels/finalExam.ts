import examSeedSql from '../../db/exam_seed.sql?raw';
import seedSql from '../../db/seed.sql?raw';

export const FINAL_EXAM_CASE = {
  id: 'EXAMEN_FINAL',
  title: 'Examen Final: El Robo del Códice de Obsidiana',
  brief:
    'Sin tutorial ni pistas. El 2 de abril de 2026 desapareció el «Códice de Obsidiana» del Archivo Histórico de Puerto Bruma. Explora libremente las tablas (SHOW TABLES; DESCRIBE ...; SELECT ...), identifica al autor del retiro y a su cómplice, y entrega una consulta SQL que muestre una fila por sospechoso con: nombre, acción realizada sobre el Códice esa noche y monto de su transferencia desde Cuenta Extranjera.',
  seedSql: examSeedSql,
  suspects: ['Sofía Méndez', 'Mateo Ríos', 'Valeria Luna', 'Tomás Vega', 'Nadia Solís'],
  culpritName: 'Mateo Ríos',
  accompliceName: 'Tomás Vega',
  referenceProofSql:
    "SELECT i.nombre, r.accion, t.monto FROM investigadores i JOIN registros r ON r.investigador_id = i.id JOIN archivos a ON a.id = r.archivo_id JOIN transferencias t ON t.investigador_id = i.id WHERE a.titulo = 'Códice de Obsidiana' AND r.fecha_hora LIKE '2026-04-02%' AND t.origen = 'Cuenta Extranjera';",
  wrongProofSql: 'SELECT nombre, departamento, nivel_acceso FROM investigadores;',
};

/**
 * Generates an exportable real MySQL script (.sql) for the "Paso a MySQL real" guide,
 * including schema, data, stored procedure, user function, GRANT/REVOKE, two-session transaction, and backup notes.
 */
export function buildRealMysqlExportScript(): string {
  const mysqlSeed = seedSql
    .replace(/INTEGER PRIMARY KEY/g, 'INT PRIMARY KEY')
    .replace(/TEXT COLLATE NOCASE/g, 'VARCHAR(120)')
    .replace(/\bTEXT\b/g, 'VARCHAR(40)');

  return `-- ============================================================
-- Detective SQL: El Jaguar de Jade — Script para MySQL Real
-- Compatible con MySQL 8.0+ y MySQL Workbench
-- ============================================================

CREATE DATABASE IF NOT EXISTS detective_sql_jaguar
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE detective_sql_jaguar;

DROP TABLE IF EXISTS depositos;
DROP TABLE IF EXISTS llamadas;
DROP TABLE IF EXISTS accesos;
DROP TABLE IF EXISTS salas;
DROP TABLE IF EXISTS empleados;

${mysqlSeed}

-- ============================================================
-- Reto 1 (MySQL real): Procedimiento almacenado
-- ============================================================
DELIMITER //
CREATE PROCEDURE accesos_por_sala(IN id_sala INT)
BEGIN
  SELECT e.nombre, a.fecha_hora
  FROM accesos a
  JOIN empleados e ON e.id = a.empleado_id
  WHERE a.sala_id = id_sala;
END //
DELIMITER ;

-- Probar: CALL accesos_por_sala(4);

-- ============================================================
-- Reto 2 (MySQL real): Permisos con mínimo privilegio
-- ============================================================
-- CREATE USER 'auditor'@'localhost' IDENTIFIED BY 'ClaveSegura_2026!';
-- GRANT SELECT ON detective_sql_jaguar.* TO 'auditor'@'localhost';
-- REVOKE DELETE ON detective_sql_jaguar.* FROM 'auditor'@'localhost';

-- ============================================================
-- Reto 3 (MySQL real): Transacción con dos sesiones
-- ============================================================
-- Sesión 1:
--   SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
--   START TRANSACTION;
--   UPDATE empleados SET salario = 36000 WHERE id = 5;
-- Sesión 2 (antes del COMMIT de Sesión 1):
--   SELECT salario FROM empleados WHERE id = 5; -- Verá 34000
-- Sesión 1:
--   ROLLBACK;

-- ============================================================
-- Reto 4 (MySQL real): Respaldo consistente desde terminal
-- ============================================================
-- mysqldump -u root -p --single-transaction detective_sql_jaguar > respaldo_museo.sql
`;
}
