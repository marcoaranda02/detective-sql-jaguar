import type { SqlEngine } from '../db/engine';
import type { LevelDefinition } from '../game/types';

export interface SimulatedWidgetCallbacks {
  onSolved: (feedback: string) => void;
  onError: (feedback: string) => void;
}

/**
 * Renders interactive widgets for simulated levels (A6, B1, B5, C5, C6, D1, D2, D4, D5, D6).
 * Every simulated level explicitly displays a "Nivel simulado" banner and validates
 * options/blanks honestly without pretending to run on a real SQL server.
 */
export function renderSimulatedWidget(
  container: HTMLElement,
  level: LevelDefinition,
  callbacks: SimulatedWidgetCallbacks,
  engine?: SqlEngine,
): void {
  switch (level.id) {
    case '0':
      renderLevelZero(container, callbacks);
      break;
    case 'A6':
      renderA6Concurrency(container, callbacks);
      break;
    case 'B1':
      renderB1Normalization(container, callbacks);
      break;
    case 'B5':
      renderB5StarSchema(container, callbacks);
      break;
    case 'C5':
      renderC5StoredProcedure(container, callbacks);
      break;
    case 'C6':
      renderC6UserFunction(container, callbacks);
      break;
    case 'D1':
      renderD1GrantRevoke(container, callbacks);
      break;
    case 'D2':
      renderD2SqlInjection(container, callbacks);
      break;
    case 'D4':
      renderD4Backups(container, callbacks);
      break;
    case 'D5':
      renderD5BiDashboard(container, callbacks, engine);
      break;
    case 'D6':
      renderD6AiAudit(container, callbacks);
      break;
    default:
      container.innerHTML = `<p style="color:var(--text-muted);">Widget simulado para ${level.code}.</p>`;
  }
}

function renderLevelZero(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  const pairs: { obj: string; desc: string; answer: string }[] = [
    { obj: '🗄️ Archivero completo de la oficina 3D', desc: 'Guarda todos los conjuntos de datos del museo', answer: 'bd' },
    { obj: '📁 Un cajón etiquetado («empleados»)', desc: 'Agrupa registros de un mismo tipo', answer: 'tabla' },
    { obj: '📄 Una ficha individual (Ana Robles)', desc: 'Un registro completo dentro del cajón', answer: 'fila' },
    { obj: '🏷️ Un campo de la ficha («puesto»)', desc: 'Un atributo específico de cada registro', answer: 'columna' },
    { obj: '🔑 Número único irrepetible (id = 1)', desc: 'Identifica sin confusión a cada fila', answer: 'clave' },
  ];

  const rows = pairs
    .map(
      (p, i) => `
      <div class="norm-row">
        <strong>${p.obj}</strong>
        <small style="color:var(--text-muted);">${p.desc}</small>
        <select class="n0-sel" data-idx="${i}">
          <option value="">-- Elige concepto SQL --</option>
          <option value="bd">Base de datos</option>
          <option value="tabla">Tabla</option>
          <option value="fila">Fila (registro)</option>
          <option value="columna">Columna (campo)</option>
          <option value="clave">Clave primaria (PK)</option>
        </select>
      </div>`,
    )
    .join('');

  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Nivel 0 — Introducción visual con objetos de tu oficina 3D</div>
      <div class="norm-grid">${rows}</div>
      <button type="button" class="btn btn-primary" id="n0-check">Comprobar fundamentos</button>
    </div>
  `;

  container.querySelector('#n0-check')?.addEventListener('click', () => {
    const selects = Array.from(container.querySelectorAll<HTMLSelectElement>('.n0-sel'));
    const ok = selects.every((s, idx) => s.value === pairs[idx].answer);
    if (ok) {
      cb.onSolved('¡Listo para investigar! Ya dominas los 5 bloques básicos de una base de datos relacional.');
    } else {
      cb.onError('Alguna pareja no coincide. Recuerda: Archivero = BD, Cajón = Tabla, Ficha = Fila, Campo = Columna, Número único = Clave primaria.');
    }
  });
}

function renderA6Concurrency(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación interactiva (sin servidor multi-sesión real)</div>
      <div class="concurrency-stage">
        <div class="detective-lane">
          <strong>Sesión A (Inspectora Vega)</strong>
          <div class="lane-step active" id="a6-step-a">1. BEGIN; UPDATE empleados SET salario = 36000 WHERE id = 5; (sin COMMIT aún)</div>
        </div>
        <div class="detective-lane">
          <strong>Sesión B (Detective Novato)</strong>
          <div class="lane-step" id="a6-step-b">2. SELECT salario FROM empleados WHERE id = 5; → ¿Lee 36000 sin confirmar o 34000?</div>
        </div>
        <button type="button" class="btn" id="a6-replay">▶ Animar conflicto</button>
      </div>

      <div class="sim-questions">
        <label>1) ¿Qué nivel evita lecturas sucias (leer cambios sin COMMIT) sin bloquear toda la tabla?
          <select id="a6-q1">
            <option value="">-- Elige nivel --</option>
            <option value="READ UNCOMMITTED">READ UNCOMMITTED</option>
            <option value="READ COMMITTED">READ COMMITTED</option>
            <option value="NONE">Ninguno</option>
          </select>
        </label>
        <label>2) ¿Qué nivel ofrece el máximo aislamiento y evita incluso filas fantasma?
          <select id="a6-q2">
            <option value="">-- Elige nivel --</option>
            <option value="READ UNCOMMITTED">READ UNCOMMITTED</option>
            <option value="READ COMMITTED">READ COMMITTED</option>
            <option value="SERIALIZABLE">SERIALIZABLE</option>
          </select>
        </label>
        <button type="button" class="btn btn-primary" id="a6-check">Validar niveles de aislamiento</button>
      </div>
    </div>
  `;

  const stepA = container.querySelector('#a6-step-a')!;
  const stepB = container.querySelector('#a6-step-b')!;
  container.querySelector('#a6-replay')?.addEventListener('click', () => {
    stepA.classList.add('pulse');
    stepB.textContent = '2. Sesión B intenta leer id = 5 mientras Sesión A no ha hecho COMMIT...';
    window.setTimeout(() => {
      stepA.classList.remove('pulse');
      stepB.textContent =
        '3. Con READ COMMITTED o superior, Sesión B lee el valor confirmado (34000), nunca el dato sucio.';
    }, 900);
  });

  container.querySelector('#a6-check')?.addEventListener('click', () => {
    const q1 = (container.querySelector('#a6-q1') as HTMLSelectElement).value;
    const q2 = (container.querySelector('#a6-q2') as HTMLSelectElement).value;
    if (q1 === 'READ COMMITTED' && q2 === 'SERIALIZABLE') {
      cb.onSolved('¡Correcto! Dominas READ COMMITTED frente a lecturas sucias y SERIALIZABLE contra fantasmas.');
    } else {
      cb.onError('Revisa tus respuestas: READ COMMITTED evita lecturas sucias y SERIALIZABLE evita filas fantasma.');
    }
  });
}

function renderB1Normalization(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  const columns: { col: string; target: 'empleados' | 'salas' | 'accesos' }[] = [
    { col: 'empleado_nombre', target: 'empleados' },
    { col: 'empleado_puesto', target: 'empleados' },
    { col: 'sala_nombre', target: 'salas' },
    { col: 'sala_piso', target: 'salas' },
    { col: 'acceso_fecha_hora', target: 'accesos' },
    { col: 'acceso_empleado_id (FK)', target: 'accesos' },
    { col: 'acceso_sala_id (FK)', target: 'accesos' },
  ];

  const rowsHtml = columns
    .map(
      (item, idx) => `
      <div class="norm-row">
        <code>${item.col}</code>
        <select data-idx="${idx}" class="b1-sel">
          <option value="">-- Tabla destino --</option>
          <option value="empleados">empleados</option>
          <option value="salas">salas</option>
          <option value="accesos">accesos</option>
        </select>
      </div>
    `,
    )
    .join('');

  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación interactiva de modelado ER / 3FN</div>
      <p style="margin:0; font-size:0.86rem; color:var(--text-muted);">
        Hoja desordenada original: <code>hoja_museo(acceso_id, acceso_fecha_hora, empleado_id, empleado_nombre, empleado_puesto, sala_id, sala_nombre, sala_piso)</code>.
        Asigna cada columna a su tabla normalizada en 3FN:
      </p>
      <div class="norm-grid">${rowsHtml}</div>
      <button type="button" class="btn btn-primary" id="b1-check">Verificar normalización 3FN</button>
    </div>
  `;

  container.querySelector('#b1-check')?.addEventListener('click', () => {
    const selects = Array.from(container.querySelectorAll<HTMLSelectElement>('.b1-sel'));
    const wrong: string[] = [];
    selects.forEach((sel, idx) => {
      if (sel.value !== columns[idx].target) {
        wrong.push(columns[idx].col);
      }
    });
    if (wrong.length === 0) {
      cb.onSolved('¡Excelente! Separaste las 3 entidades eliminando dependencias parciales y transitivas (3FN).');
    } else {
      cb.onError(`Revisa la tabla asignada para: ${wrong.join(', ')}.`);
    }
  });
}

function renderB5StarSchema(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación interactiva de Esquema en Estrella (BI)</div>
      <p style="margin:0; font-size:0.86rem; color:var(--text-muted);">
        Construye el esquema en estrella para analizar la actividad del museo: elige la tabla de <strong>Hechos</strong> central y las 3 <strong>Dimensiones</strong>.
      </p>
      <div class="sim-questions">
        <label>Centro de la estrella (Tabla de Hechos / Fact):
          <select id="b5-fact">
            <option value="">-- Elige tabla de hechos --</option>
            <option value="accesos">accesos (eventos con fecha_hora, empleado_id, sala_id)</option>
            <option value="salas">salas (catálogo de salas)</option>
            <option value="empleados">empleados (catálogo de personal)</option>
          </select>
        </label>
        <fieldset style="border:1px solid var(--border); border-radius:8px; padding:10px;">
          <legend style="font-size:0.82rem; color:var(--info);">Puntas de la estrella (marca exactamente las 3 Dimensiones):</legend>
          <label class="chk-row"><input type="checkbox" value="empleado" class="b5-dim" /> dim_empleado (quién)</label>
          <label class="chk-row"><input type="checkbox" value="sala" class="b5-dim" /> dim_sala (dónde)</label>
          <label class="chk-row"><input type="checkbox" value="fecha" class="b5-dim" /> dim_fecha (cuándo)</label>
          <label class="chk-row"><input type="checkbox" value="accesos" class="b5-dim" /> fact_accesos (hecho repetido)</label>
        </fieldset>
        <button type="button" class="btn btn-primary" id="b5-check">Validar esquema en estrella</button>
      </div>
    </div>
  `;

  container.querySelector('#b5-check')?.addEventListener('click', () => {
    const fact = (container.querySelector('#b5-fact') as HTMLSelectElement).value;
    const dims = Array.from(container.querySelectorAll<HTMLInputElement>('.b5-dim:checked')).map(
      (i) => i.value,
    );
    const okDims =
      dims.length === 3 &&
      dims.includes('empleado') &&
      dims.includes('sala') &&
      dims.includes('fecha');
    if (fact === 'accesos' && okDims) {
      cb.onSolved('¡Esquema en estrella completo! Hechos: accesos; Dimensiones: empleado, sala y fecha.');
    } else {
      cb.onError('La tabla de hechos debe ser «accesos» y las tres dimensiones deben ser empleado, sala y fecha.');
    }
  });
}

function renderC5StoredProcedure(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación de plantilla MySQL (CREATE PROCEDURE / CALL)</div>
      <pre class="lesson-code">
[1] accesos_por_sala([2] id_sala INT)
BEGIN
  SELECT * FROM accesos WHERE sala_id = id_sala;
END;

[3] accesos_por_sala(4);
      </pre>
      <div class="sim-questions">
        <label>Hueco [1]:
          <select id="c5-1">
            <option value="">-- Elige --</option>
            <option value="CREATE PROCEDURE">CREATE PROCEDURE</option>
            <option value="CREATE VIEW">CREATE VIEW</option>
            <option value="CREATE TABLE">CREATE TABLE</option>
          </select>
        </label>
        <label>Hueco [2] (parámetro de entrada):
          <select id="c5-2">
            <option value="">-- Elige --</option>
            <option value="IN">IN</option>
            <option value="FROM">FROM</option>
            <option value="WHERE">WHERE</option>
          </select>
        </label>
        <label>Hueco [3] (invocar en MySQL):
          <select id="c5-3">
            <option value="">-- Elige --</option>
            <option value="CALL">CALL</option>
            <option value="RUN">RUN</option>
            <option value="SELECT">SELECT</option>
          </select>
        </label>
        <button type="button" class="btn btn-primary" id="c5-check">Verificar procedimiento</button>
      </div>
    </div>
  `;

  container.querySelector('#c5-check')?.addEventListener('click', () => {
    const v1 = (container.querySelector('#c5-1') as HTMLSelectElement).value;
    const v2 = (container.querySelector('#c5-2') as HTMLSelectElement).value;
    const v3 = (container.querySelector('#c5-3') as HTMLSelectElement).value;
    if (v1 === 'CREATE PROCEDURE' && v2 === 'IN' && v3 === 'CALL') {
      cb.onSolved('¡Plantilla MySQL correcta! CREATE PROCEDURE con parámetro IN y llamada mediante CALL.');
    } else {
      cb.onError('Revisa los huecos: en MySQL se define con CREATE PROCEDURE, parámetro IN y se ejecuta con CALL.');
    }
  });
}

function renderC6UserFunction(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación de plantilla MySQL (CREATE FUNCTION)</div>
      <pre class="lesson-code">
[1] bono_anual(salario INT) [2] INT DETERMINISTIC
BEGIN
  [3] salario * 2;
END;
      </pre>
      <div class="sim-questions">
        <label>Hueco [1]:
          <select id="c6-1">
            <option value="">-- Elige --</option>
            <option value="CREATE FUNCTION">CREATE FUNCTION</option>
            <option value="CREATE PROCEDURE">CREATE PROCEDURE</option>
            <option value="CREATE TRIGGER">CREATE TRIGGER</option>
          </select>
        </label>
        <label>Hueco [2] (declarar tipo de retorno):
          <select id="c6-2">
            <option value="">-- Elige --</option>
            <option value="RETURNS">RETURNS</option>
            <option value="RETURN">RETURN</option>
            <option value="OUTPUT">OUTPUT</option>
          </select>
        </label>
        <label>Hueco [3] (devolver el resultado):
          <select id="c6-3">
            <option value="">-- Elige --</option>
            <option value="RETURN">RETURN</option>
            <option value="RETURNS">RETURNS</option>
            <option value="CALL">CALL</option>
          </select>
        </label>
        <button type="button" class="btn btn-primary" id="c6-check">Verificar función de usuario</button>
      </div>
    </div>
  `;

  container.querySelector('#c6-check')?.addEventListener('click', () => {
    const v1 = (container.querySelector('#c6-1') as HTMLSelectElement).value;
    const v2 = (container.querySelector('#c6-2') as HTMLSelectElement).value;
    const v3 = (container.querySelector('#c6-3') as HTMLSelectElement).value;
    if (v1 === 'CREATE FUNCTION' && v2 === 'RETURNS' && v3 === 'RETURN') {
      cb.onSolved('¡Exacto! CREATE FUNCTION declara el tipo con RETURNS y entrega el valor con RETURN.');
    } else {
      cb.onError('Recuerda: CREATE FUNCTION + RETURNS en la cabecera y RETURN dentro de BEGIN ... END.');
    }
  });
}

function renderD1GrantRevoke(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación de permisos MySQL (GRANT / REVOKE)</div>
      <pre class="lesson-code">
-- 1) Otorgar solo lectura sobre accesos al rol auditor:
[1] [2] ON museo.accesos TO 'auditor'@'localhost';

-- 2) Retirar permiso de borrado sobre accesos:
[3] [4] ON museo.accesos FROM 'auditor'@'localhost';
      </pre>
      <div class="sim-questions">
        <label>Hueco [1]:
          <select id="d1-1">
            <option value="">-- Elige --</option>
            <option value="GRANT">GRANT</option>
            <option value="ALLOW">ALLOW</option>
            <option value="REVOKE">REVOKE</option>
          </select>
        </label>
        <label>Hueco [2] (mínimo privilegio para leer):
          <select id="d1-2">
            <option value="">-- Elige --</option>
            <option value="SELECT">SELECT</option>
            <option value="ALL PRIVILEGES">ALL PRIVILEGES</option>
            <option value="DROP">DROP</option>
          </select>
        </label>
        <label>Hueco [3] (retirar permiso):
          <select id="d1-3">
            <option value="">-- Elige --</option>
            <option value="REVOKE">REVOKE</option>
            <option value="GRANT">GRANT</option>
            <option value="REMOVE">REMOVE</option>
          </select>
        </label>
        <label>Hueco [4] (permiso destructivo a retirar):
          <select id="d1-4">
            <option value="">-- Elige --</option>
            <option value="DELETE">DELETE</option>
            <option value="SELECT">SELECT</option>
            <option value="SHOW">SHOW</option>
          </select>
        </label>
        <button type="button" class="btn btn-primary" id="d1-check">Validar mínimo privilegio</button>
      </div>
    </div>
  `;

  container.querySelector('#d1-check')?.addEventListener('click', () => {
    const v1 = (container.querySelector('#d1-1') as HTMLSelectElement).value;
    const v2 = (container.querySelector('#d1-2') as HTMLSelectElement).value;
    const v3 = (container.querySelector('#d1-3') as HTMLSelectElement).value;
    const v4 = (container.querySelector('#d1-4') as HTMLSelectElement).value;
    if (v1 === 'GRANT' && v2 === 'SELECT' && v3 === 'REVOKE' && v4 === 'DELETE') {
      cb.onSolved('¡Mínimo privilegio aplicado! GRANT SELECT otorga lectura y REVOKE DELETE bloquea borrados.');
    } else {
      cb.onError('Revisa los 4 huecos: GRANT SELECT para leer y REVOKE DELETE para quitar el permiso de borrado.');
    }
  });
}

function renderD2SqlInjection(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación de seguridad e inyección SQL (entorno ficticio)</div>
      <div class="lane-step" style="border-left-color:var(--danger);">
        <strong>Código vulnerable detectado:</strong><br/>
        <code>"SELECT * FROM empleados WHERE nombre = '" + inputUsuario + "';"</code><br/>
        <small style="color:var(--danger);">Si alguien ingresa <code>' OR '1'='1</code>, devuelve todos los empleados.</small>
      </div>
      <div class="sim-questions">
        <label>Elige la implementación segura contra SQL Injection y robo de credenciales:
          <select id="d2-opt">
            <option value="">-- Selecciona una opción --</option>
            <option value="concat">Concatenar con comillas dobles y guardar contraseñas en texto plano</option>
            <option value="param">Consulta parametrizada: db.execute("SELECT id, nombre FROM empleados WHERE nombre = ?", [inputUsuario]) + contraseñas con hash y TLS</option>
            <option value="replace">Solo borrar la palabra SELECT del input del usuario</option>
          </select>
        </label>
        <button type="button" class="btn btn-primary" id="d2-check">Validar corrección de seguridad</button>
      </div>
    </div>
  `;

  container.querySelector('#d2-check')?.addEventListener('click', () => {
    const opt = (container.querySelector('#d2-opt') as HTMLSelectElement).value;
    if (opt === 'param') {
      cb.onSolved('¡Excelente! Las consultas parametrizadas separan el SQL de los datos del usuario, neutralizando SQL Injection.');
    } else {
      cb.onError('Esa opción sigue siendo insegura. Debes usar consultas parametrizadas (?) + hash de contraseñas + TLS.');
    }
  });
}

function renderD4Backups(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación de decisiones: respaldos, recuperación y mantenimiento</div>
      <div class="sim-questions">
        <label>1) ¿Cuál es la mejor estrategia de respaldo para minimizar pérdida de datos (RPO)?
          <select id="d4-1">
            <option value="">-- Elige estrategia --</option>
            <option value="none">Guardar una copia manual en USB una vez al año</option>
            <option value="full_inc">Respaldo completo periódico + incrementales/binlog frecuentes, probando restauraciones en un entorno de prueba</option>
            <option value="same_disk">Copiar la tabla dentro de la misma base de datos</option>
          </select>
        </label>
        <label>2) Tras cargar millones de accesos nuevos, las consultas con índice se vuelven lentas. ¿Qué mantenimiento aplicas?
          <select id="d4-2">
            <option value="">-- Elige acción --</option>
            <option value="drop_all">Borrar todos los índices y claves primarias</option>
            <option value="analyze">Actualizar estadísticas (ANALYZE TABLE) y reorganizar/reconstruir índices fragmentados</option>
            <option value="restart">Reiniciar el monitor del usuario</option>
          </select>
        </label>
        <button type="button" class="btn btn-primary" id="d4-check">Validar plan de continuidad</button>
      </div>
    </div>
  `;

  container.querySelector('#d4-check')?.addEventListener('click', () => {
    const q1 = (container.querySelector('#d4-1') as HTMLSelectElement).value;
    const q2 = (container.querySelector('#d4-2') as HTMLSelectElement).value;
    if (q1 === 'full_inc' && q2 === 'analyze') {
      cb.onSolved('¡Plan aprobado! Respaldos completos + incrementales probados y mantenimiento de estadísticas/índices.');
    } else {
      cb.onError('Revisa tus decisiones: combina respaldo completo + incremental con pruebas de restauración y actualiza estadísticas/índices.');
    }
  });
}

function renderD5BiDashboard(
  container: HTMLElement,
  cb: SimulatedWidgetCallbacks,
  engine?: SqlEngine,
): void {
  const roomData: [string, number][] = [];
  const depositData: [string, number][] = [];

  if (engine) {
    const r1 = engine.executeInternalCheck(
      'SELECT s.nombre, COUNT(*) AS total FROM accesos a JOIN salas s ON s.id = a.sala_id GROUP BY s.nombre ORDER BY total DESC;',
    );
    r1.rows.forEach((r) => roomData.push([String(r[0]), Number(r[1])]));

    const r2 = engine.executeInternalCheck(
      'SELECT e.nombre, SUM(d.monto) AS total FROM depositos d JOIN empleados e ON e.id = d.empleado_id GROUP BY e.nombre ORDER BY total DESC;',
    );
    r2.rows.forEach((r) => depositData.push([String(r[0]), Number(r[1])]));
  }

  const maxRoom = Math.max(1, ...roomData.map((d) => d[1]));
  const maxDep = Math.max(1, ...depositData.map((d) => d[1]));

  const renderBars = (items: [string, number][], max: number, color: string) =>
    items
      .map(
        ([label, val]) => `
        <div class="bar-row">
          <span class="bar-label">${label}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((val / max) * 100)}%; background:${color};"></div></div>
          <span class="bar-val">${val.toLocaleString('es-MX')}</span>
        </div>`,
      )
      .join('');

  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Tablero BI interactivo · Datos en vivo + Exportación CSV para Power BI</div>
      <div class="bi-chart">
        <strong style="font-size:0.84rem; color:var(--info);">Accesos por sala</strong>
        ${renderBars(roomData, maxRoom, 'var(--info)')}
      </div>
      <div class="bi-chart">
        <strong style="font-size:0.84rem; color:var(--jade);">Total depositado en marzo por empleado</strong>
        ${renderBars(depositData, maxDep, 'var(--jade)')}
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-amber" id="d5-export">⬇ Exportar CSV para Power BI</button>
        <span id="d5-export-status" style="font-size:0.8rem; color:var(--text-muted); align-self:center;"></span>
      </div>
      <div class="sim-questions">
        <label>Según las gráficas del tablero, ¿quién concentra el mayor monto total en depósitos?
          <select id="d5-ans">
            <option value="">-- Elige empleado --</option>
            <option value="Ana Robles">Ana Robles</option>
            <option value="Elena Cruz">Elena Cruz</option>
            <option value="Fabián Ortega">Fabián Ortega</option>
            <option value="Carla Ibarra">Carla Ibarra</option>
          </select>
        </label>
        <button type="button" class="btn btn-primary" id="d5-check">Confirmar informe BI</button>
      </div>
    </div>
  `;

  let exported = false;
  container.querySelector('#d5-export')?.addEventListener('click', () => {
    const csvLines = ['categoria,etiqueta,valor'];
    roomData.forEach(([k, v]) => csvLines.push(`accesos_sala,"${k}",${v}`));
    depositData.forEach(([k, v]) => csvLines.push(`depositos_marzo,"${k}",${v}`));
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'museo_puerto_bruma_powerbi.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    exported = true;
    const status = container.querySelector('#d5-export-status');
    if (status) status.textContent = '✓ CSV descargado (museo_puerto_bruma_powerbi.csv)';
  });

  container.querySelector('#d5-check')?.addEventListener('click', () => {
    const ans = (container.querySelector('#d5-ans') as HTMLSelectElement).value;
    if (ans === 'Elena Cruz') {
      cb.onSolved(
        exported
          ? '¡Informe BI verificado y CSV exportado listo para Power BI!'
          : '¡Informe BI verificado! (También puedes pulsar Exportar CSV cuando quieras abrirlo en Power BI).',
      );
    } else {
      cb.onError('Revisa la gráfica de depósitos: observa quién lidera con 284,000.');
    }
  });
}

function renderD6AiAudit(container: HTMLElement, cb: SimulatedWidgetCallbacks): void {
  container.innerHTML = `
    <div class="sim-widget">
      <div class="sim-banner">Simulación de auditoría IA (consultas preescritas, sin API externa)</div>
      <div class="sim-questions">
        <div class="norm-row">
          <strong>Propuesta IA #1:</strong>
          <code>SELECT empleado_id, SUM(monto) FROM depositos WHERE SUM(monto) &gt; 100000 GROUP BY empleado_id;</code>
          <select id="d6-1">
            <option value="">-- Detecta el error --</option>
            <option value="ok">No tiene errores</option>
            <option value="having">Usa SUM(monto) en WHERE en vez de HAVING</option>
            <option value="alias">Falta un alias en depositos</option>
          </select>
        </div>

        <div class="norm-row">
          <strong>Propuesta IA #2:</strong>
          <code>SELECT e.nombre, a.fecha_hora FROM empleados e JOIN accesos a;</code>
          <select id="d6-2">
            <option value="">-- Detecta el error --</option>
            <option value="ok">No tiene errores</option>
            <option value="on">Falta la cláusula ON en el JOIN (producto cartesiano)</option>
            <option value="order">Falta ORDER BY</option>
          </select>
        </div>

        <div class="norm-row">
          <strong>Propuesta IA #3:</strong>
          <code>DELETE FROM accesos;</code>
          <select id="d6-3">
            <option value="">-- Detecta el error --</option>
            <option value="ok">No tiene errores</option>
            <option value="where">Falta cláusula WHERE: borraría toda la tabla</option>
            <option value="semicolon">Sobra el punto y coma</option>
          </select>
        </div>

        <button type="button" class="btn btn-primary" id="d6-check">Validar auditoría IA</button>
      </div>
    </div>
  `;

  container.querySelector('#d6-check')?.addEventListener('click', () => {
    const a1 = (container.querySelector('#d6-1') as HTMLSelectElement).value;
    const a2 = (container.querySelector('#d6-2') as HTMLSelectElement).value;
    const a3 = (container.querySelector('#d6-3') as HTMLSelectElement).value;
    if (a1 === 'having' && a2 === 'on' && a3 === 'where') {
      cb.onSolved('¡Auditoría impecable! Detectaste WHERE vs HAVING, JOIN sin ON y DELETE sin WHERE.');
    } else {
      cb.onError('Alguna revisión no coincide. Revisa las tres consultas buscando agregados en WHERE, JOIN sin ON y DELETE sin WHERE.');
    }
  });
}
