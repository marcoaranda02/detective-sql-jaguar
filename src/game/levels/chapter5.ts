import type { LevelDefinition } from '../types';

export const CHAPTER_5_LEVELS: LevelDefinition[] = [
  {
    id: 'D1',
    chapter: 5,
    order: 510,
    code: 'D1',
    concept: 'Roles y permisos',
    title: 'Principio de mínimo privilegio',
    dialogue:
      'Inspectora Vega: «Nunca más daremos permisos totales a cualquiera. Completa las instrucciones GRANT y REVOKE para que el rol auditor solo pueda leer (SELECT) y no borrar datos».',
    miniLesson: {
      title: 'Control de acceso con GRANT y REVOKE',
      explanation:
        'GRANT otorga privilegios específicos sobre tablas o bases de datos a un usuario o rol; REVOKE los revoca.',
      exampleSql: "GRANT SELECT ON museo.salas TO 'becario'@'localhost';\nREVOKE DELETE ON museo.salas FROM 'becario'@'localhost';",
      exampleCaption: 'Asigna únicamente lectura y retira permisos destructivos.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) GRANT y REVOKE siguen la misma lógica (GRANT SELECT ON dbo.salas TO rol_auditor), además existe DENY para bloquear explícitamente incluso si otro rol lo permite.',
    objective: 'Completa GRANT y REVOKE aplicando el mínimo privilegio.',
    hints: [
      'Usa GRANT SELECT para otorgar solo lectura al rol auditor.',
      'Usa REVOKE DELETE para quitar el permiso de borrado.',
      'Las palabras clave son GRANT, SELECT, REVOKE y DELETE.',
    ],
    evidence: {
      id: 'ev-D1',
      title: 'Permisos de mínimo privilegio',
      detail: 'El rol auditor solo tiene SELECT sobre las bitácoras y se revocó DELETE.',
      roomId: 4,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
  {
    id: 'D2',
    chapter: 5,
    order: 520,
    code: 'D2',
    concept: 'Autenticación, cifrado e inyección SQL',
    title: 'Neutralizar una inyección SQL',
    dialogue:
      'Inspectora Vega: «Detectamos una consulta vulnerable en el portal interno del museo: concatena directamente la entrada del usuario. Elige la versión segura parametrizada».',
    miniLesson: {
      title: 'Consultas parametrizadas contra SQL Injection',
      explanation:
        "Concatenar strings permite entradas como `' OR '1'='1` que alteran la lógica de la consulta. Las consultas preparadas (? o @param) separan código SQL de datos.",
      exampleSql: 'SELECT id, nombre FROM usuarios WHERE correo = ? AND hash_clave = ?;',
      exampleCaption: 'Los marcadores ? impiden que el texto del usuario se interprete como SQL.',
    },
    tsqlNote:
      'En SQL Server (T-SQL / ADO.NET) se usan parámetros nombrados con @ (ej. WHERE correo = @correo) junto con sp_executesql y contraseñas siempre hasheadas (nunca en texto plano).',
    objective: 'Analiza la consulta vulnerable y elige la versión parametrizada segura.',
    hints: [
      'Descarta cualquier opción que concatene la variable con + o interpolación directa en el string SQL.',
      'Busca la consulta preparada con marcador de parámetro (?) y contraseñas almacenadas con hash.',
      'Elige la opción con `WHERE nombre = ?` y verificación por hash + cifrado TLS.',
    ],
    evidence: {
      id: 'ev-D2',
      title: 'Vulnerabilidad SQLi cerrada',
      detail: 'El acceso del museo migró a consultas parametrizadas y cifrado en tránsito.',
      roomId: 5,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
  {
    id: 'D3',
    chapter: 5,
    order: 530,
    code: 'D3',
    concept: 'Auditoría (Trigger)',
    title: 'Disparador de cambios de salario',
    dialogue:
      'Inspectora Vega: «Ya preparamos la tabla auditoria_salarios(empleado_id, salario_anterior, salario_nuevo). Completa y ejecuta este disparador (traducido a SQLite ejecutable) para registrar automáticamente cada cambio de salario».',
    miniLesson: {
      title: 'Automatizar auditorías con CREATE TRIGGER',
      explanation:
        'Un disparador (trigger) se ejecuta automáticamente cuando ocurre un INSERT, UPDATE o DELETE, teniendo acceso a los valores OLD (antes) y NEW (después).',
      exampleSql:
        'CREATE TRIGGER trg_log_precio AFTER UPDATE OF precio ON productos\nBEGIN\n  INSERT INTO log_precios(prod_id, viejo, nuevo) VALUES (OLD.id, OLD.precio, NEW.precio);\nEND;',
      exampleCaption: 'Registra automáticamente el precio anterior y nuevo tras cada UPDATE.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) los triggers son a nivel de conjunto y usan las tablas virtuales INSERTED y DELETED en vez de NEW y OLD.',
    objective:
      'Completa el disparador que anote cada cambio de salario en auditoria_salarios (ejecutable en el motor).',
    hints: [
      'El disparador debe dispararse AFTER UPDATE OF salario ON empleados.',
      'Inserta (OLD.id, OLD.salario, NEW.salario) en auditoria_salarios.',
      'Escribe: CREATE TRIGGER trg_auditoria_salario AFTER UPDATE OF salario ON empleados BEGIN INSERT INTO auditoria_salarios (empleado_id, salario_anterior, salario_nuevo) VALUES (OLD.id, OLD.salario, NEW.salario); END;',
    ],
    evidence: {
      id: 'ev-D3',
      title: 'Auditoría automática activa',
      detail: 'Cualquier modificación salarial queda registrada en auditoria_salarios.',
      roomId: 1,
    },
    mode: 'readwrite',
    kind: 'state',
    prepSql:
      'CREATE TABLE auditoria_salarios (id INTEGER PRIMARY KEY AUTOINCREMENT, empleado_id INTEGER, salario_anterior INTEGER, salario_nuevo INTEGER);',
    customValidator: 'd3_audit_trigger',
    starterSql:
      'CREATE TRIGGER trg_auditoria_salario\nAFTER UPDATE OF salario ON empleados\nBEGIN\n  INSERT INTO auditoria_salarios (empleado_id, salario_anterior, salario_nuevo)\n  VALUES (OLD.id, /* completa aqui */, /* completa aqui */);\nEND;',
    solutionSql:
      'CREATE TRIGGER trg_auditoria_salario AFTER UPDATE OF salario ON empleados BEGIN INSERT INTO auditoria_salarios (empleado_id, salario_anterior, salario_nuevo) VALUES (OLD.id, OLD.salario, NEW.salario); END;',
    wrongQueryForTest:
      'CREATE TRIGGER trg_auditoria_salario AFTER UPDATE OF salario ON empleados BEGIN INSERT INTO auditoria_salarios (empleado_id, salario_anterior, salario_nuevo) VALUES (OLD.id, 0, 0); END;',
  },
  {
    id: 'D4',
    chapter: 5,
    order: 540,
    code: 'D4',
    concept: 'Respaldos y mantenimiento',
    title: 'Plan de recuperación del museo',
    dialogue:
      'Inspectora Vega: «¿Qué pasa si falla el disco del servidor a las 3:00 AM? Toma las decisiones correctas de respaldos, recuperación y mantenimiento de índices en este simulador».',
    miniLesson: {
      title: 'Respaldos, RPO/RTO y mantenimiento de índices',
      explanation:
        'Un respaldo completo periódico más respaldos incrementales/binlog reduce la pérdida de datos (RPO). Actualizar estadísticas (ANALYZE TABLE) y reconstruir índices fragmentados mantiene el rendimiento.',
      exampleSql: '-- En MySQL real:\n-- mysqldump --single-transaction museo > respaldo.sql\n-- ANALYZE TABLE accesos;',
      exampleCaption: 'Comandos típicos de respaldo consistente y mantenimiento.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) se usa BACKUP DATABASE ... TO DISK (Full, Differential y Transaction Log) y ALTER INDEX ... REBUILD / REORGANIZE + UPDATE STATISTICS.',
    objective: 'Resuelve el minijuego de decisiones sobre respaldos, recuperación y mantenimiento.',
    hints: [
      'Un respaldo nunca sirve si no se prueba restaurándolo periódicamente.',
      'Combinar respaldo completo semanal + incrementales/logs diarios equilibra espacio y recuperación punto en el tiempo.',
      'Cuando un índice se fragmenta o cambian mucho los datos, se actualizan estadísticas / se reconstruye el índice.',
    ],
    evidence: {
      id: 'ev-D4',
      title: 'Plan de continuidad certificado',
      detail: 'Respaldos probados con restauración periódica y mantenimiento de estadísticas.',
      roomId: 5,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
  {
    id: 'D5',
    chapter: 5,
    order: 550,
    code: 'D5',
    concept: 'Tablero BI y exportación CSV',
    title: 'Reporte ejecutivo para Power BI',
    dialogue:
      'Inspectora Vega: «La junta del museo necesita un tablero visual con accesos por sala y depósitos por empleado, y un archivo CSV listo para abrirlo en Power BI».',
    miniLesson: {
      title: 'De consultas SQL a Business Intelligence (BI)',
      explanation:
        'Las consultas agregadas alimentan tableros visuales. Exportar resultados limpios a CSV permite importarlos directamente en Power BI, Excel o Looker.',
      exampleSql:
        'SELECT s.nombre AS sala, COUNT(*) AS total_accesos FROM accesos a JOIN salas s ON s.id = a.sala_id GROUP BY s.nombre;',
      exampleCaption: 'Consulta base que alimenta la gráfica de barras por sala.',
    },
    tsqlNote:
      'En Microsoft BI puedes conectar Power BI directamente a SQL Server o importar CSV/vistas ya preparadas en esquema en estrella.',
    objective:
      'Explora las gráficas del tablero, exporta los datos a CSV (para Power BI) y confirma el hallazgo principal.',
    hints: [
      'Observa las dos gráficas generadas directamente desde los datos del museo.',
      'Pulsa «Exportar CSV para Power BI» para descargar los datos listos.',
      'Identifica qué empleado concentra el mayor total depositado (Elena Cruz, 284000).',
    ],
    evidence: {
      id: 'ev-D5',
      title: 'Tablero BI y CSV entregados',
      detail: 'Gráficas de accesos y depósitos verificadas y exportadas a CSV.',
      roomId: 1,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
  {
    id: 'D6',
    chapter: 5,
    order: 560,
    code: 'D6',
    concept: 'Integración con APIs y uso de IA',
    title: 'Auditar consultas propuestas por un asistente IA',
    dialogue:
      'Inspectora Vega: «Un asistente automático propuso tres consultas SQL para nuestra API del museo, pero todas tienen errores sutiles. Como detective senior, nunca confíes a ciegas: detecta el fallo en cada una».',
    miniLesson: {
      title: 'Revisar SQL generado por IA antes de llevarlo a producción',
      explanation:
        'Las herramientas de IA aceleran el trabajo, pero pueden confundir WHERE con HAVING, olvidar condiciones ON en JOINs (producto cartesiano) o emitir DELETE sin WHERE.',
      exampleSql:
        '-- Incorrecto: SELECT dept, SUM(v) FROM ventas WHERE SUM(v) > 100 GROUP BY dept;\n-- Correcto:   SELECT dept, SUM(v) FROM ventas GROUP BY dept HAVING SUM(v) > 100;',
      exampleCaption: 'Revisar la semántica y probar siempre en entorno controlado evita incidentes.',
    },
    tsqlNote:
      'Tanto en MySQL como en SQL Server, cualquier SQL generado por IA o consumido desde una API debe pasar por revisión humana, consultas parametrizadas y pruebas automatizadas.',
    objective:
      'Revisa las 3 consultas preescritas del «asistente» y señala el error exacto de cada una.',
    hints: [
      'Consulta 1 usa SUM(monto) dentro de WHERE en lugar de HAVING.',
      'Consulta 2 hace JOIN sin cláusula ON, provocando un producto cartesiano.',
      'Consulta 3 ejecuta DELETE sin WHERE, lo que borraría todos los registros.',
    ],
    evidence: {
      id: 'ev-D6',
      title: 'Auditoría IA completada',
      detail: 'Los tres errores críticos de consultas generadas fueron bloqueados antes de producción.',
      roomId: 5,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
];
