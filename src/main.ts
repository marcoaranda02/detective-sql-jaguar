import { createSqlEngine } from './db/engine';
import { MySqlCompatError } from './db/mysql';

async function bootHito1Demo(): Promise<void> {
  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = `
    <main style="font-family: system-ui, sans-serif; max-width: 960px; margin: 24px auto; padding: 20px; background: #0f141d; color: #e6edf3; border-radius: 12px; border: 1px solid #263145;">
      <header style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #263145; padding-bottom:12px; margin-bottom:16px;">
        <div>
          <h1 style="margin:0; font-size:1.4rem; color:#4ee1a0;">Detective SQL: El Jaguar de Jade</h1>
          <p style="margin:4px 0 0; color:#9fb0c7; font-size:0.9rem;">Hito 1 — Verificación de motor sql.js (.wasm local) y capa de compatibilidad MySQL</p>
        </div>
        <span id="wasm-status" style="padding:6px 12px; border-radius:999px; background:#1c2b3a; color:#ffd166; font-size:0.85rem;">Cargando sql-wasm.wasm...</span>
      </header>
      <section style="display:grid; gap:12px;">
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button data-q="SHOW TABLES;" class="preset">SHOW TABLES;</button>
          <button data-q="DESCRIBE empleados;" class="preset">DESCRIBE empleados;</button>
          <button data-q="SELECT nombre, puesto, salario / 12 AS mensual FROM empleados;" class="preset">División decimal (/)</button>
          <button data-q="SELECT CONCAT(nombre, ' (', puesto, ')') AS ficha, CHAR_LENGTH(nombre) AS letras FROM empleados;" class="preset">CONCAT + CHAR_LENGTH</button>
          <button data-q="PRAGMA table_info(empleados);" class="preset">Probar bloqueo SQLite</button>
        </div>
        <textarea id="sql-input" rows="4" style="width:100%; box-sizing:border-box; padding:12px; border-radius:8px; background:#090d14; color:#e6edf3; border:1px solid #30415c; font-family: monospace; font-size:14px;">SELECT * FROM empleados;</textarea>
        <div>
          <button id="run-btn" style="padding:10px 18px; border-radius:8px; border:none; background:#4ee1a0; color:#091118; font-weight:700; cursor:pointer;">Ejecutar SQL (Ctrl+Enter)</button>
        </div>
        <div id="output" style="overflow:auto; background:#090d14; border:1px solid #263145; border-radius:8px; padding:12px; min-height:140px;"></div>
      </section>
    </main>
  `;

  document.body.style.margin = '0';
  document.body.style.background = '#070a0f';

  const statusEl = document.getElementById('wasm-status')!;
  const inputEl = document.getElementById('sql-input') as HTMLTextAreaElement;
  const runBtn = document.getElementById('run-btn') as HTMLButtonElement;
  const outputEl = document.getElementById('output')!;

  try {
    const engine = await createSqlEngine({ mode: 'readonly' });
    statusEl.textContent = 'WASM activo (MySQL sim)';
    statusEl.style.background = '#123629';
    statusEl.style.color = '#4ee1a0';

    const runQuery = () => {
      try {
        const res = engine.execute(inputEl.value);
        const header = res.columns
          .map((c) => `<th style="text-align:left; padding:8px; border-bottom:1px solid #263145; color:#7dd3fc;">${escapeHtml(c)}</th>`)
          .join('');
        const body = res.rows
          .map(
            (row) =>
              `<tr>${row
                .map((cell) => `<td style="padding:8px; border-bottom:1px solid #172030;">${escapeHtml(cell === null ? 'NULL' : String(cell))}</td>`)
                .join('')}</tr>`,
          )
          .join('');
        outputEl.innerHTML = `
          <div style="font-size:0.85rem; color:#9fb0c7; margin-bottom:8px;">Filas: ${res.totalRows}${res.truncated ? ' (mostrando 200)' : ''}</div>
          <table style="width:100%; border-collapse:collapse; font-size:0.9rem;">
            <thead><tr>${header}</tr></thead>
            <tbody>${body}</tbody>
          </table>
        `;
      } catch (err) {
        if (err instanceof MySqlCompatError) {
          outputEl.innerHTML = `
            <div style="color:#ff7b72; font-weight:600;">${escapeHtml(err.message)}</div>
            <div style="color:#ffd166; margin-top:6px; font-size:0.9rem;">Pista: ${escapeHtml(err.hint)}</div>
          `;
        } else {
          outputEl.innerHTML = `<div style="color:#ff7b72;">${escapeHtml(String(err))}</div>`;
        }
      }
    };

    runBtn.addEventListener('click', runQuery);
    inputEl.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runQuery();
      }
    });

    app.querySelectorAll<HTMLButtonElement>('.preset').forEach((btn) => {
      btn.style.cssText =
        'padding:6px 10px; border-radius:6px; border:1px solid #30415c; background:#162030; color:#e6edf3; cursor:pointer; font-size:0.82rem;';
      btn.addEventListener('click', () => {
        inputEl.value = btn.dataset.q ?? '';
        runQuery();
      });
    });

    runQuery();
  } catch (err) {
    statusEl.textContent = 'Error cargando WASM';
    statusEl.style.background = '#3d1518';
    statusEl.style.color = '#ff7b72';
    outputEl.textContent = String(err);
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

void bootHito1Demo();
