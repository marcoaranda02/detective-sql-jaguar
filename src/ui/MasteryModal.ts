import { createSqlEngine, type SqlEngine } from '../db/engine';
import { MySqlCompatError, type QueryResult } from '../db/mysql';
import { buildRealMysqlExportScript, FINAL_EXAM_CASE } from '../game/levels/finalExam';
import {
  CHAPTER_EXAMS,
  CONCEPT_VARIANTS,
  getDailyColdCases,
  getSkillMap,
} from '../game/levels/mastery';
import { saveProgress, todayIsoDate } from '../game/storage';
import type { PlayerProgress } from '../game/types';
import { compareQueryResults, hasFromClause } from '../game/validator';

type MasteryTab = 'skills' | 'cold' | 'exams' | 'final' | 'sandbox';

/**
 * Renders the "Ruta de Dominio, Examen Final, Modo Libre y Paso a MySQL Real" modal body.
 */
export async function renderMasteryModal(
  container: HTMLElement,
  progress: PlayerProgress,
  initialTab: MasteryTab = 'skills',
): Promise<void> {
  const sandboxEngine = await createSqlEngine({ mode: 'readwrite' });
  const refEngine = await createSqlEngine({ mode: 'readonly' });
  const examEngine = await createSqlEngine({ seed: FINAL_EXAM_CASE.seedSql, mode: 'readonly' });
  const examRefEngine = await createSqlEngine({ seed: FINAL_EXAM_CASE.seedSql, mode: 'readonly' });

  let activeTab: MasteryTab = initialTab;

  const render = () => {
    const tabBtn = (id: MasteryTab, label: string) =>
      `<button type="button" class="btn ${activeTab === id ? 'btn-primary' : ''}" data-mtab="${id}">${label}</button>`;

    container.innerHTML = `
      <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:14px;">
        ${tabBtn('skills', 'Mapa de habilidades')}
        ${tabBtn('cold', 'Casos fríos / Variantes')}
        ${tabBtn('exams', 'Exámenes (80%)')}
        ${tabBtn('final', 'Examen Final (Caso nuevo)')}
        ${tabBtn('sandbox', 'Modo Libre + MySQL Real')}
      </div>
      <div id="mastery-tab-body"></div>
    `;

    container.querySelectorAll<HTMLButtonElement>('[data-mtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.mtab as MasteryTab;
        render();
      });
    });

    const body = container.querySelector('#mastery-tab-body') as HTMLElement;
    if (activeTab === 'skills') renderSkillMapTab(body, progress);
    if (activeTab === 'cold') renderColdCasesTab(body, progress, sandboxEngine, refEngine);
    if (activeTab === 'exams') renderExamsTab(body, progress, sandboxEngine, refEngine);
    if (activeTab === 'final') renderFinalExamTab(body, progress, examEngine, examRefEngine);
    if (activeTab === 'sandbox') renderSandboxAndMysqlTab(body, sandboxEngine);
  };

  render();
}

function renderSkillMapTab(body: HTMLElement, progress: PlayerProgress): void {
  const map = getSkillMap(progress);
  const masteredCount = map.filter((m) => m.mastered).length;
  const rows = map
    .map(
      (item) => `
      <div class="schema-card" style="border-color:${item.mastered ? 'var(--jade)' : 'var(--border)'};">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="color:${item.mastered ? 'var(--jade)' : 'var(--text)'};">${escapeHtml(item.concept)}</strong>
          <span class="progress-pill" style="${item.mastered ? '' : 'background:#1b2434; color:var(--text-muted);'}">
            ${item.mastered ? '✓ Dominado' : `${item.distinctDays}/2 días`}
          </span>
        </div>
      </div>`,
    )
    .join('');

  body.innerHTML = `
    <p style="margin-top:0; font-size:0.88rem; color:var(--text-muted);">
      Un concepto queda <strong>Dominado</strong> al resolver <strong>2 variantes sin pistas en días distintos</strong>.
      Progreso actual: <strong>${masteredCount} / ${map.length}</strong> conceptos dominados.
    </p>
    <div class="schema-grid">${rows}</div>
  `;
}

function renderColdCasesTab(
  body: HTMLElement,
  progress: PlayerProgress,
  engine: SqlEngine,
  refEngine: SqlEngine,
): void {
  const cold = getDailyColdCases(progress, 3);
  const allOptions = CONCEPT_VARIANTS.map(
    (v) => `<option value="${v.id}">[${escapeHtml(v.concept)}] ${escapeHtml(v.prompt)}</option>`,
  ).join('');

  const coldChips = cold
    .map(
      (c) =>
        `<button type="button" class="btn btn-amber cold-pick" data-vid="${c.id}">❄ ${escapeHtml(c.concept)}</button>`,
    )
    .join('');

  body.innerHTML = `
    <div style="display:grid; gap:10px;">
      <div>
        <strong style="font-size:0.86rem; color:var(--amber);">Casos fríos sugeridos hoy (repaso espaciado):</strong>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">${coldChips}</div>
      </div>
      <label style="font-size:0.84rem; display:grid; gap:4px;">O elige cualquiera de las ${CONCEPT_VARIANTS.length} variantes sin pistas (3 por concepto):
        <select id="var-select" style="padding:7px; border-radius:6px; background:#0b1018; color:var(--text); border:1px solid var(--border);">${allOptions}</select>
      </label>
      <div id="var-prompt" class="objective-box"></div>
      <textarea id="var-sql" rows="3" placeholder="Escribe tu consulta MySQL sin pistas..." style="width:100%; padding:10px; border-radius:8px; background:#090d14; color:var(--text); border:1px solid var(--border); font-family:monospace;"></textarea>
      <button type="button" class="btn btn-primary" id="var-run">Validar reto sin pistas</button>
      <div id="var-fb" class="feedback-banner"></div>
      <div id="var-res" class="results-wrap" style="min-height:90px;"></div>
    </div>
  `;

  const sel = body.querySelector('#var-select') as HTMLSelectElement;
  const promptEl = body.querySelector('#var-prompt')!;
  const sqlEl = body.querySelector('#var-sql') as HTMLTextAreaElement;
  const fbEl = body.querySelector('#var-fb')!;
  const resEl = body.querySelector('#var-res')!;

  const updatePrompt = () => {
    const v = CONCEPT_VARIANTS.find((x) => x.id === sel.value) ?? CONCEPT_VARIANTS[0];
    promptEl.innerHTML = `<strong>Reto sin pistas · ${escapeHtml(v.concept)}</strong><div>${escapeHtml(v.prompt)}</div>`;
    fbEl.className = 'feedback-banner';
  };

  sel.addEventListener('change', updatePrompt);
  body.querySelectorAll<HTMLButtonElement>('.cold-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.vid) {
        sel.value = btn.dataset.vid;
        updatePrompt();
      }
    });
  });

  body.querySelector('#var-run')?.addEventListener('click', () => {
    const v = CONCEPT_VARIANTS.find((x) => x.id === sel.value) ?? CONCEPT_VARIANTS[0];
    engine.reset({ mode: 'readonly' });
    refEngine.reset({ mode: 'readonly' });
    try {
      const playerRes = engine.execute(sqlEl.value);
      resEl.innerHTML = renderMiniTable(playerRes);
      if (!hasFromClause(playerRes.normalizedSql)) {
        fbEl.className = 'feedback-banner visible err';
        fbEl.textContent = 'No se permiten respuestas escritas a mano sin FROM.';
        return;
      }
      const refRes = refEngine.execute(v.solutionSql);
      const outcome = compareQueryResults(playerRes, refRes, Boolean(v.orderMatters));
      if (outcome.ok) {
        const today = todayIsoDate();
        const dates = progress.masteryDates[v.concept] ?? [];
        if (!dates.includes(today)) {
          dates.push(today);
          progress.masteryDates[v.concept] = dates;
        }
        saveProgress(progress);
        fbEl.className = 'feedback-banner visible ok';
        fbEl.textContent = `¡Variante superada sin pistas! Progreso en «${v.concept}»: ${dates.length}/2 días distintos.`;
      } else {
        progress.failedAttempts[v.id] = (progress.failedAttempts[v.id] ?? 0) + 1;
        saveProgress(progress);
        fbEl.className = 'feedback-banner visible err';
        fbEl.textContent = outcome.feedback;
      }
    } catch (err) {
      fbEl.className = 'feedback-banner visible err';
      fbEl.textContent =
        err instanceof MySqlCompatError ? `${err.message} — ${err.hint}` : String(err);
    }
  });

  if (cold[0]) sel.value = cold[0].id;
  updatePrompt();
}

function renderExamsTab(
  body: HTMLElement,
  progress: PlayerProgress,
  engine: SqlEngine,
  refEngine: SqlEngine,
): void {
  const chapters = Object.keys(CHAPTER_EXAMS).map(Number);
  let selectedChapter = chapters[0];
  let qIndex = 0;
  const results = new Map<string, boolean>();

  const draw = () => {
    const qs = CHAPTER_EXAMS[selectedChapter];
    const q = qs[qIndex];
    const passedCount = qs.filter((item) => results.get(item.id)).length;
    const pct = Math.round((passedCount / qs.length) * 100);
    const best = progress.examScores[selectedChapter] ?? 0;

    body.innerHTML = `
      <div style="display:grid; gap:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div style="display:flex; gap:6px;">
            ${chapters
              .map(
                (ch) =>
                  `<button type="button" class="btn ${ch === selectedChapter ? 'btn-amber' : ''}" data-exch="${ch}">Examen Cap. ${ch}</button>`,
              )
              .join('')}
          </div>
          <span class="progress-pill">Actual: ${pct}% (Mejor: ${best}% · Mín. 80%)</span>
        </div>
        <div class="objective-box">
          <strong>Pregunta ${qIndex + 1} de ${qs.length} (sin pistas ni nombre de cláusula)</strong>
          <div>${escapeHtml(q.prompt)}</div>
        </div>
        <textarea id="ex-sql" rows="3" placeholder="Escribe tu consulta SQL..." style="width:100%; padding:10px; border-radius:8px; background:#090d14; color:var(--text); border:1px solid var(--border); font-family:monospace;"></textarea>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="ex-run">Evaluar pregunta</button>
          <button type="button" class="btn" id="ex-prev" ${qIndex === 0 ? 'disabled' : ''}>← Anterior</button>
          <button type="button" class="btn" id="ex-next" ${qIndex === qs.length - 1 ? 'disabled' : ''}>Siguiente →</button>
        </div>
        <div id="ex-fb" class="feedback-banner"></div>
      </div>
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-exch]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedChapter = Number(b.dataset.exch);
        qIndex = 0;
        draw();
      });
    });
    body.querySelector('#ex-prev')?.addEventListener('click', () => {
      qIndex = Math.max(0, qIndex - 1);
      draw();
    });
    body.querySelector('#ex-next')?.addEventListener('click', () => {
      qIndex = Math.min(qs.length - 1, qIndex + 1);
      draw();
    });

    body.querySelector('#ex-run')?.addEventListener('click', () => {
      const sql = (body.querySelector('#ex-sql') as HTMLTextAreaElement).value;
      const fb = body.querySelector('#ex-fb')!;
      engine.reset({ mode: 'readonly' });
      refEngine.reset({ mode: 'readonly' });
      try {
        const pRes = engine.execute(sql);
        if (!hasFromClause(pRes.normalizedSql)) {
          fb.className = 'feedback-banner visible err';
          fb.textContent = 'Debes consultar las tablas reales con FROM.';
          return;
        }
        const rRes = refEngine.execute(q.solutionSql);
        const out = compareQueryResults(pRes, rRes, Boolean(q.orderMatters));
        if (out.ok) {
          results.set(q.id, true);
          const newPct = Math.round((qs.filter((i) => results.get(i.id)).length / qs.length) * 100);
          if (newPct > (progress.examScores[selectedChapter] ?? 0)) {
            progress.examScores[selectedChapter] = newPct;
            saveProgress(progress);
          }
          fb.className = 'feedback-banner visible ok';
          fb.textContent =
            newPct >= 80
              ? `¡Pregunta correcta! Examen del Capítulo ${selectedChapter} APROBADO (${newPct}%).`
              : `¡Pregunta correcta! Llevas ${newPct}% (necesitas 80% para aprobar).`;
        } else {
          fb.className = 'feedback-banner visible err';
          fb.textContent = out.feedback;
        }
      } catch (err) {
        fb.className = 'feedback-banner visible err';
        fb.textContent = err instanceof MySqlCompatError ? `${err.message} — ${err.hint}` : String(err);
      }
    });
  };

  draw();
}

function renderFinalExamTab(
  body: HTMLElement,
  progress: PlayerProgress,
  examEngine: SqlEngine,
  examRefEngine: SqlEngine,
): void {
  const opts = FINAL_EXAM_CASE.suspects
    .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
    .join('');

  body.innerHTML = `
    <div style="display:grid; gap:10px;">
      <div class="objective-box">
        <strong>${escapeHtml(FINAL_EXAM_CASE.title)}</strong>
        <div style="font-size:0.86rem;">${escapeHtml(FINAL_EXAM_CASE.brief)}</div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <label style="font-size:0.82rem; display:grid; gap:4px;">Autor del retiro:
          <select id="fe-culprit" style="padding:6px; background:#0b1018; color:var(--text); border:1px solid var(--border); border-radius:6px;"><option value="">-- Elige --</option>${opts}</select>
        </label>
        <label style="font-size:0.82rem; display:grid; gap:4px;">Cómplice (alarma):
          <select id="fe-acc" style="padding:6px; background:#0b1018; color:var(--text); border:1px solid var(--border); border-radius:6px;"><option value="">-- Elige --</option>${opts}</select>
        </label>
      </div>

      <textarea id="fe-sql" rows="4" placeholder="Empieza con SHOW TABLES; o DESCRIBE registros; para investigar el nuevo caso..." style="width:100%; padding:10px; border-radius:8px; background:#090d14; color:var(--text); border:1px solid var(--border); font-family:monospace;">SHOW TABLES;</textarea>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn" id="fe-explore">Explorar (ejecutar SQL)</button>
        <button type="button" class="btn btn-primary" id="fe-submit">Entregar acusación + consulta final</button>
      </div>
      <div id="fe-fb" class="feedback-banner"></div>
      <div id="fe-res" class="results-wrap" style="min-height:110px;"></div>
    </div>
  `;

  const sqlEl = body.querySelector('#fe-sql') as HTMLTextAreaElement;
  const fbEl = body.querySelector('#fe-fb')!;
  const resEl = body.querySelector('#fe-res')!;

  body.querySelector('#fe-explore')?.addEventListener('click', () => {
    try {
      const res = examEngine.execute(sqlEl.value);
      resEl.innerHTML = renderMiniTable(res);
      fbEl.className = 'feedback-banner visible warn';
      fbEl.textContent = 'Consulta de exploración ejecutada sobre la base del Archivo Histórico.';
    } catch (err) {
      fbEl.className = 'feedback-banner visible err';
      fbEl.textContent = err instanceof MySqlCompatError ? `${err.message} — ${err.hint}` : String(err);
    }
  });

  body.querySelector('#fe-submit')?.addEventListener('click', () => {
    const culprit = (body.querySelector('#fe-culprit') as HTMLSelectElement).value;
    const acc = (body.querySelector('#fe-acc') as HTMLSelectElement).value;
    if (
      culprit !== FINAL_EXAM_CASE.culpritName ||
      acc !== FINAL_EXAM_CASE.accompliceName
    ) {
      fbEl.className = 'feedback-banner visible err';
      fbEl.textContent =
        'La acusación no coincide con los registros del Archivo Histórico. Sigue investigando las tablas.';
      return;
    }

    try {
      const pRes = examEngine.execute(sqlEl.value);
      resEl.innerHTML = renderMiniTable(pRes);
      if (!hasFromClause(pRes.normalizedSql)) {
        fbEl.className = 'feedback-banner visible err';
        fbEl.textContent = 'Tu consulta justificativa debe consultar las tablas reales con FROM.';
        return;
      }
      const rRes = examRefEngine.execute(FINAL_EXAM_CASE.referenceProofSql);
      const out = compareQueryResults(pRes, rRes, false);
      if (out.ok) {
        if (!progress.completedLevels.includes(FINAL_EXAM_CASE.id)) {
          progress.completedLevels.push(FINAL_EXAM_CASE.id);
          saveProgress(progress);
        }
        fbEl.className = 'feedback-banner visible ok';
        fbEl.textContent =
          '¡EXAMEN FINAL SUPERADO! Has resuelto «El Robo del Códice de Obsidiana» sin pistas ni tutorial.';
      } else {
        fbEl.className = 'feedback-banner visible err';
        fbEl.textContent = `Acusación correcta, pero revisa tu consulta justificativa: ${out.feedback}`;
      }
    } catch (err) {
      fbEl.className = 'feedback-banner visible err';
      fbEl.textContent = err instanceof MySqlCompatError ? `${err.message} — ${err.hint}` : String(err);
    }
  });
}

function renderSandboxAndMysqlTab(body: HTMLElement, engine: SqlEngine): void {
  body.innerHTML = `
    <div style="display:grid; gap:14px;">
      <section style="display:grid; gap:8px;">
        <strong style="color:var(--jade);">Modo Libre — Experimenta con las tablas del museo</strong>
        <textarea id="sb-sql" rows="3" style="width:100%; padding:10px; border-radius:8px; background:#090d14; color:var(--text); border:1px solid var(--border); font-family:monospace;">SELECT e.nombre, COUNT(a.id) AS accesos FROM empleados e LEFT JOIN accesos a ON a.empleado_id = e.id GROUP BY e.id, e.nombre;</textarea>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn btn-primary" id="sb-run">Ejecutar en Modo Libre</button>
          <button type="button" class="btn" id="sb-reset">Reiniciar tablas</button>
        </div>
        <div id="sb-fb" class="feedback-banner"></div>
        <div id="sb-res" class="results-wrap" style="min-height:90px;"></div>
      </section>

      <section style="border-top:1px solid var(--border); padding-top:12px; display:grid; gap:8px;">
        <strong style="color:var(--amber);">Paso a MySQL real (MySQL 8 + MySQL Workbench)</strong>
        <ol style="margin:0; padding-left:20px; font-size:0.86rem; color:var(--text-muted); display:grid; gap:4px;">
          <li>Instala <strong>MySQL Community Server 8.x</strong> y <strong>MySQL Workbench</strong> desde <code>dev.mysql.com</code>.</li>
          <li>Descarga el script exportado del museo con el botón inferior y ábrelo en MySQL Workbench (<em>File → Open SQL Script → Execute</em>).</li>
          <li>Repite en un servidor MySQL real los retos avanzados incluidos al final del script: <code>CREATE PROCEDURE</code> + <code>CALL</code>, usuarios con <code>GRANT/REVOKE</code>, transacciones concurrentes en <strong>dos pestañas/sesiones simultáneas</strong> y respaldo con <code>mysqldump --single-transaction</code>.</li>
        </ol>
        <div>
          <button type="button" class="btn btn-amber" id="btn-download-mysql">⬇ Descargar script MySQL real (.sql)</button>
        </div>
      </section>
    </div>
  `;

  const sqlEl = body.querySelector('#sb-sql') as HTMLTextAreaElement;
  const fbEl = body.querySelector('#sb-fb')!;
  const resEl = body.querySelector('#sb-res')!;

  body.querySelector('#sb-run')?.addEventListener('click', () => {
    try {
      const res = engine.execute(sqlEl.value);
      resEl.innerHTML = renderMiniTable(res);
      fbEl.className = 'feedback-banner visible ok';
      fbEl.textContent = res.notice ?? `Consulta ejecutada (${res.totalRows} filas).`;
    } catch (err) {
      fbEl.className = 'feedback-banner visible err';
      fbEl.textContent = err instanceof MySqlCompatError ? `${err.message} — ${err.hint}` : String(err);
    }
  });

  body.querySelector('#sb-reset')?.addEventListener('click', () => {
    engine.reset({ mode: 'readwrite' });
    fbEl.className = 'feedback-banner visible warn';
    fbEl.textContent = 'Tablas del Modo Libre reiniciadas.';
  });

  body.querySelector('#btn-download-mysql')?.addEventListener('click', () => {
    const script = buildRealMysqlExportScript();
    const blob = new Blob([script], { type: 'text/sql;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'detective_sql_mysql_real.sql';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
}

function renderMiniTable(res: QueryResult): string {
  if (res.columns.length === 0) {
    return `<div class="results-meta">${escapeHtml(res.notice ?? 'Sin filas devueltas.')}</div>`;
  }
  const head = res.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const rows = res.rows
    .map(
      (r) =>
        `<tr>${r.map((c) => `<td>${c === null ? '<span class="null-val">NULL</span>' : escapeHtml(String(c))}</td>`).join('')}</tr>`,
    )
    .join('');
  return `<div class="results-meta">${res.totalRows} fila(s)</div><table class="sql-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
