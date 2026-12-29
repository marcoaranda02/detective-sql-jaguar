import type { LevelDefinition } from '../types';

export const CHAPTER_2_LEVELS: LevelDefinition[] = [
  {
    id: 'A1',
    chapter: 2,
    order: 210,
    code: 'A1',
    concept: 'INSERT',
    title: 'Alta del Almacén',
    dialogue:
      'Inspectora Vega: «Con el caso cerrado, toca ordenar el expediente del museo. Necesitamos dar de alta el nuevo Almacén en la tabla salas».',
    miniLesson: {
      title: 'Insertar filas nuevas con INSERT INTO',
      explanation:
        'INSERT INTO agrega una fila nueva respetando el orden de columnas de la tabla (o especificándolas entre paréntesis).',
      exampleSql: "INSERT INTO galeria VALUES (9, 'Patio Norte', 1);",
      exampleCaption: 'Agrega una nueva fila con id 9, nombre Patio Norte y piso 1.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) INSERT INTO ... VALUES funciona igual; si la tabla usa IDENTITY en lugar de AUTO_INCREMENT, omites la columna id al insertar.',
    objective: "Registra la sala 6, 'Almacén', piso 0.",
    hints: [
      'La tabla salas tiene las columnas (id, nombre, piso).',
      "Usa INSERT INTO salas VALUES (6, 'Almacén', 0);",
      "Escribe: INSERT INTO salas VALUES (6,'Almacén',0);",
    ],
    evidence: {
      id: 'ev-A1',
      title: 'Sala 6 registrada',
      detail: 'El Almacén en piso 0 ya figura en el catálogo oficial del museo.',
      roomId: 4,
    },
    mode: 'readwrite',
    kind: 'state',
    solutionSql: "INSERT INTO salas VALUES (6,'Almacén',0);",
    checkSql: 'SELECT * FROM salas WHERE id = 6;',
    wrongQueryForTest: "INSERT INTO salas VALUES (6,'Otro',1);",
  },
  {
    id: 'A2',
    chapter: 2,
    order: 220,
    code: 'A2',
    concept: 'UPDATE',
    title: 'Suspensión preventiva',
    dialogue:
      'Inspectora Vega: «Recursos Humanos pide actualizar el expediente: cambia el puesto del empleado 5 a Suspendida. ¡Nunca olvides el WHERE!».',
    miniLesson: {
      title: 'Modificar registros con UPDATE ... SET ... WHERE',
      explanation:
        'UPDATE modifica columnas existentes. Siempre incluye WHERE para no sobrescribir toda la tabla.',
      exampleSql: "UPDATE socios SET estado = 'Inactivo' WHERE id = 12;",
      exampleCaption: 'Actualiza el estado únicamente del socio con id 12.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) la sintaxis básica es idéntica, y además admite UPDATE t SET ... FROM tabla t JOIN ... para actualizaciones con JOIN.',
    objective: "Cambia el puesto del empleado 5 a 'Suspendida'.",
    hints: [
      'Usa UPDATE empleados SET puesto = ...',
      'Filtra exclusivamente al empleado 5 con WHERE id = 5.',
      "Escribe: UPDATE empleados SET puesto = 'Suspendida' WHERE id = 5;",
    ],
    evidence: {
      id: 'ev-A2',
      title: 'Expediente actualizado (#5)',
      detail: 'El puesto del empleado 5 quedó actualizado a Suspendida sin alterar al resto del personal.',
      roomId: 1,
    },
    mode: 'readwrite',
    kind: 'state',
    solutionSql: "UPDATE empleados SET puesto = 'Suspendida' WHERE id = 5;",
    checkSql: 'SELECT id, puesto FROM empleados;',
    wrongQueryForTest: "UPDATE empleados SET puesto = 'Suspendida' WHERE id = 1;",
  },
  {
    id: 'A3',
    chapter: 2,
    order: 230,
    code: 'A3',
    concept: 'DELETE',
    title: 'Limpiar registro duplicado',
    dialogue:
      'Inspectora Vega: «El lector de tarjetas duplicó un registro de acceso con id 11. Bórralo del expediente sin tocar los demás».',
    miniLesson: {
      title: 'Eliminar filas específicas con DELETE FROM ... WHERE',
      explanation:
        'DELETE FROM borra las filas que cumplan la condición WHERE. Sin WHERE borrarías toda la tabla (aquí está bloqueado por seguridad).',
      exampleSql: 'DELETE FROM alertas WHERE id = 99;',
      exampleCaption: 'Elimina únicamente la alerta con id 99.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) DELETE FROM tabla WHERE ... es idéntico; también permite DELETE TOP (1) FROM tabla WHERE ... para limitar filas borradas.',
    objective: 'Borra el registro duplicado con id 11.',
    hints: [
      'El duplicado está en la tabla accesos con id = 11.',
      'Usa DELETE FROM accesos WHERE id = 11;',
      'Escribe: DELETE FROM accesos WHERE id = 11;',
    ],
    evidence: {
      id: 'ev-A3',
      title: 'Bitácora depurada',
      detail: 'El acceso duplicado #11 fue eliminado limpiamente.',
      roomId: 4,
    },
    mode: 'readwrite',
    kind: 'state',
    prepSql: "INSERT INTO accesos VALUES (11,5,4,'2026-03-14 22:17:00');",
    solutionSql: 'DELETE FROM accesos WHERE id = 11;',
    checkSql: 'SELECT id FROM accesos;',
    wrongQueryForTest: 'DELETE FROM accesos WHERE id = 10;',
  },
  {
    id: 'A4',
    chapter: 2,
    order: 240,
    code: 'A4',
    concept: 'Transacciones y ACID',
    title: 'Deshacer un borrado equivocado',
    dialogue:
      'Inspectora Vega: «Un técnico casi borra llamadas clave del empleado 5. Practica una transacción: inicia con START TRANSACTION, ejecuta el DELETE por origen_id = 5 y deshazlo con ROLLBACK».',
    miniLesson: {
      title: 'Atomicidad con START TRANSACTION y ROLLBACK',
      explanation:
        'Una transacción agrupa cambios para que se confirmen juntos (COMMIT) o se reviertan por completo si hubo un error (ROLLBACK).',
      exampleSql: 'START TRANSACTION;\nDELETE FROM notas WHERE autor_id = 3;\nROLLBACK;',
      exampleCaption: 'Abre transacción, borra temporalmente y revierte todo dejando la tabla intacta.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) se escribe BEGIN TRANSACTION (o BEGIN TRAN) en vez de START TRANSACTION; COMMIT y ROLLBACK funcionan igual.',
    objective: 'Alguien inicia un borrado equivocado: deshazlo.',
    hints: [
      'Empieza con START TRANSACTION; seguido de DELETE FROM llamadas WHERE origen_id = 5;',
      'Cierra con ROLLBACK; para revertir el borrado.',
      'Escribe: START TRANSACTION; DELETE FROM llamadas WHERE origen_id = 5; ROLLBACK;',
    ],
    evidence: {
      id: 'ev-A4',
      title: 'Evidencia salvada con ROLLBACK',
      detail: 'Las 6 llamadas del expediente permanecieron intactas gracias a la atomicidad ACID.',
      roomId: 5,
    },
    mode: 'readwrite',
    kind: 'state',
    requiredStatements: ['START TRANSACTION', 'DELETE', 'ROLLBACK'],
    solutionSql: 'START TRANSACTION; DELETE FROM llamadas WHERE origen_id = 5; ROLLBACK;',
    checkSql: 'SELECT COUNT(*) FROM llamadas;',
    wrongQueryForTest: 'START TRANSACTION; DELETE FROM llamadas WHERE origen_id = 5; COMMIT;',
  },
  {
    id: 'A5',
    chapter: 2,
    order: 250,
    code: 'A5',
    concept: 'SAVEPOINT y errores',
    title: 'Punto de guardado en el expediente',
    dialogue:
      'Inspectora Vega: «Ahora suspende al empleado 6 dentro de una transacción, marca un SAVEPOINT p1, simula el borrado accidental de sus llamadas, regresa solo a p1 y confirma con COMMIT».',
    miniLesson: {
      title: 'Reversión parcial con SAVEPOINT y ROLLBACK TO SAVEPOINT',
      explanation:
        'SAVEPOINT crea un marcador intermedio dentro de una transacción para deshacer solo lo ocurrido después de ese punto y conservar lo anterior.',
      exampleSql:
        "START TRANSACTION;\nUPDATE socios SET estado = 'Pausa' WHERE id = 2;\nSAVEPOINT sp1;\nDELETE FROM pagos WHERE socio_id = 2;\nROLLBACK TO SAVEPOINT sp1;\nCOMMIT;",
      exampleCaption: 'Conserva el UPDATE y deshace únicamente el DELETE posterior a sp1.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) se usa SAVE TRANSACTION p1; y ROLLBACK TRANSACTION p1; en lugar de SAVEPOINT / ROLLBACK TO SAVEPOINT.',
    objective:
      'Suspende al empleado 6, marca un punto, borra por error sus llamadas y regresa solo al punto.',
    hints: [
      "Inicia con START TRANSACTION; UPDATE empleados SET puesto = 'Suspendido' WHERE id = 6; SAVEPOINT p1;",
      'Borra con DELETE FROM llamadas WHERE origen_id = 6; y vuelve atrás con ROLLBACK TO SAVEPOINT p1;',
      "Cierra con COMMIT; — Completo: START TRANSACTION; UPDATE empleados SET puesto = 'Suspendido' WHERE id = 6; SAVEPOINT p1; DELETE FROM llamadas WHERE origen_id = 6; ROLLBACK TO SAVEPOINT p1; COMMIT;",
    ],
    evidence: {
      id: 'ev-A5',
      title: 'Reversión quirúrgica con SAVEPOINT',
      detail: 'El empleado #6 quedó Suspendido y las 6 llamadas se conservaron sin pérdidas.',
      roomId: 5,
    },
    mode: 'readwrite',
    kind: 'state',
    requiredStatements: [
      'START TRANSACTION',
      'UPDATE',
      'SAVEPOINT',
      'DELETE',
      'ROLLBACK TO SAVEPOINT',
      'COMMIT',
    ],
    solutionSql:
      "START TRANSACTION; UPDATE empleados SET puesto = 'Suspendido' WHERE id = 6; SAVEPOINT p1; DELETE FROM llamadas WHERE origen_id = 6; ROLLBACK TO SAVEPOINT p1; COMMIT;",
    checkSql: 'SELECT puesto, (SELECT COUNT(*) FROM llamadas) FROM empleados WHERE id = 6;',
    wrongQueryForTest:
      "START TRANSACTION; UPDATE empleados SET puesto = 'Suspendido' WHERE id = 6; DELETE FROM llamadas WHERE origen_id = 6; COMMIT;",
  },
  {
    id: 'A6',
    chapter: 2,
    order: 260,
    code: 'A6',
    concept: 'Concurrencia y aislamiento',
    title: 'Dos detectives, una misma fila',
    dialogue:
      'Inspectora Vega: «Dos detectives intentan editar el mismo expediente al mismo tiempo. Observa la simulación y elige el nivel de aislamiento correcto para evitar lecturas sucias y fantasmas».',
    miniLesson: {
      title: 'Niveles de aislamiento de transacciones',
      explanation:
        'READ UNCOMMITTED permite lecturas sucias; READ COMMITTED evita lecturas sucias; REPEATABLE READ evita lecturas no repetibles (predeterminado en MySQL InnoDB); SERIALIZABLE evita incluso lecturas fantasma.',
      exampleSql: 'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;',
      exampleCaption: 'Configura el nivel de aislamiento en una sesión MySQL real.',
    },
    tsqlNote:
      'En SQL Server (T-SQL) el nivel predeterminado es READ COMMITTED (a diferencia de REPEATABLE READ en MySQL InnoDB) y también existe SNAPSHOT.',
    objective:
      'Observa la animación de dos detectives editando la misma fila y selecciona el nivel de aislamiento que resuelve cada escenario.',
    hints: [
      'Una «lectura sucia» ocurre cuando una sesión lee datos aún no confirmados (COMMIT) de otra.',
      'READ COMMITTED impide lecturas sucias, pero SERIALIZABLE es el único nivel estándar que bloquea también filas fantasma.',
      'Para evitar lecturas sucias sin bloquear todo: READ COMMITTED; para máxima protección contra fantasmas: SERIALIZABLE.',
    ],
    evidence: {
      id: 'ev-A6',
      title: 'Protocolo de concurrencia definido',
      detail: 'El equipo ahora coordina ediciones simultáneas con el nivel de aislamiento adecuado.',
      roomId: 1,
    },
    mode: 'readwrite',
    kind: 'simulated',
    simulated: true,
  },
];
