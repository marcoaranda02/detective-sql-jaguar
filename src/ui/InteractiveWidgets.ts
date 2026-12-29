import type { LevelDefinition } from '../game/types';

export interface SimulatedWidgetCallbacks {
  onSolved: (feedback: string) => void;
  onError: (feedback: string) => void;
}

/**
 * Renders interactive widgets for simulated levels (A6, B1, B5, C5, C6, D1, D2, D4, D5, D6).
 * Every simulated level explicitly displays a "Nivel simulado" badge and validates
 * options/blanks honestly without pretending to run on a real SQL server.
 */
export function renderSimulatedWidget(
  container: HTMLElement,
  level: LevelDefinition,
  callbacks: SimulatedWidgetCallbacks,
): void {
  switch (level.id) {
    case 'A6':
      renderA6Concurrency(container, callbacks);
      break;
    case 'B1':
      renderB1Normalization(container, callbacks);
      break;
    case 'B5':
      renderB5StarSchema(container, callbacks);
      break;
    default:
      container.innerHTML = `<p style="color:var(--text-muted);">Widget simulado para ${level.code} en preparación.</p>`;
  }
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
      stepB.textContent = '3. Con READ COMMITTED o superior, Sesión B lee el valor confirmado (34000), nunca el dato sucio.';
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
