import { createSqlEngine, type SqlEngine } from '../db/engine';
import { MySqlCompatError, type QueryResult } from '../db/mysql';
import { CHAPTER_1_EPILOGUE, CHAPTER_1_LEVELS } from '../game/levels/chapter1';
import { loadProgress, resetProgress, saveProgress, todayIsoDate } from '../game/storage';
import type { LevelDefinition, PlayerProgress } from '../game/types';
import { validateLevelExecution } from '../game/validator';
import { SqlEditorPanel } from './EditorPanel';
import { renderSimulatedWidget } from './InteractiveWidgets';
import { renderMasteryModal } from './MasteryModal';

const SUSPECT_NAMES = [
  'Ana Robles',
  'Bruno Salas',
  'Carla Ibarra',
  'Diego Montes',
  'Elena Cruz',
  'Fabián Ortega',
  'Gloria Peña',
  'Hugo Lara',
];

const SCHEMA_DOCS = [
  {
    table: 'empleados',
    cols: ['id (PK)', 'nombre', 'puesto', 'salario', 'estatura_cm'],
  },
  {
    table: 'salas',
    cols: ['id (PK)', 'nombre', 'piso'],
  },
  {
    table: 'accesos',
    cols: ['id (PK)', 'empleado_id', 'sala_id', 'fecha_hora'],
  },
  {
    table: 'llamadas',
    cols: ['id (PK)', 'origen_id', 'destino_id', 'fecha_hora', 'duracion_seg'],
  },
  {
    table: 'depositos',
    cols: ['id (PK)', 'empleado_id', 'fecha', 'monto', 'concepto'],
  },
];

const GLOSSARY = [
  ['SELECT ... FROM ...', 'Elige qué columnas leer y de qué tabla.'],
  ['WHERE', 'Filtra filas que cumplen una condición.'],
  ['AND / OR / BETWEEN', 'Combina condiciones o filtra rangos inclusivos.'],
  ['JOIN ... ON ...', 'Une filas de dos tablas usando claves relacionadas.'],
  ['ORDER BY', 'Ordena el resultado ascendente (ASC) o descendente (DESC).'],
  ['GROUP BY / HAVING', 'Agrupa filas para sumar/contar y filtra grupos agregados.'],
  ['IN (SELECT ...)', 'Filtra usando los valores devueltos por una subconsulta.'],
  ['SHOW TABLES / DESCRIBE', 'Inspecciona las tablas y columnas disponibles (sintaxis MySQL).'],
];

export interface AppShellCallbacks {
  onLevelChanged?: (level: LevelDefinition) => void;
  onEvidenceUnlocked?: (level: LevelDefinition, totalCompleted: number) => void;
  onOpenModal?: (modal: 'archivero' | 'tablero' | 'acerca' | 'epilogo' | null) => void;
  onFocusCamera?: (focus: 'overview' | 'computer' | 'notebook' | 'corkboard' | 'cabinet' | 'museum') => void;
  onMuteChanged?: (muted: boolean) => void;
  onReducedMotionChanged?: (reduced: boolean) => void;
}

export class AppShell {
  private root: HTMLElement;
  private levels: LevelDefinition[];
  private progress: PlayerProgress;
  private playerEngine!: SqlEngine;
  private refEngine!: SqlEngine;
  private editor!: SqlEditorPanel;
  private callbacks: AppShellCallbacks;

  private progressPillEl!: HTMLElement;
  private storyMountEl!: HTMLElement;
  private feedbackEl!: HTMLElement;
  private resultsEl!: HTMLElement;
  private nextBtnEl!: HTMLButtonElement;
  private modalBackdropEl!: HTMLElement;
  private modalTitleEl!: HTMLElement;
  private modalBodyEl!: HTMLElement;

  constructor(root: HTMLElement, levels: LevelDefinition[] = CHAPTER_1_LEVELS, callbacks: AppShellCallbacks = {}) {
    this.root = root;
    this.levels = levels;
    this.progress = loadProgress();
    this.callbacks = callbacks;

    if (!this.levels.some((l) => l.id === this.progress.currentLevelId)) {
      this.progress.currentLevelId = this.levels[0].id;
    }
  }

  public async mount(): Promise<void> {
    this.playerEngine = await createSqlEngine({ mode: 'readonly' });
    this.refEngine = await createSqlEngine({ mode: 'readonly' });

    this.root.innerHTML = `
      <div class="app-shell" id="app-shell-root">
        <header class="topbar">
          <div class="brand">
            <div class="brand-badge" aria-hidden="true">SQL</div>
            <div>
              <h1>Detective SQL: El Jaguar de Jade</h1>
              <small>Puerto Bruma · 14 de marzo de 2026 · Sintaxis MySQL</small>
            </div>
          </div>
          <div class="topbar-actions">
            <button class="progress-pill" id="progress-pill" type="button" title="Abrir Expediente de Casos (Cap. 0–6)" style="cursor:pointer;">📂 0 / ${this.levels.length}</button>
            <button class="btn btn-amber" id="btn-notebook" type="button" aria-pressed="false">📓 Asomarse a la libreta</button>
            <button class="btn" id="btn-toggle-3d" type="button">Oficina 3D</button>
            <button class="btn btn-primary" id="btn-mastery" type="button">Dominio / Examen</button>
            <button class="btn" id="btn-archivero" type="button">Archivero</button>
            <button class="btn" id="btn-tablero" type="button">Tablero</button>
            <button class="btn" id="btn-mute" type="button" aria-pressed="${this.progress.muted}">${this.progress.muted ? '🔇 Silencio' : '🔊 Música/Lluvia'}</button>
            <button class="btn" id="btn-motion" type="button" aria-pressed="${this.progress.reducedMotion}">${this.progress.reducedMotion ? '⏸ Sin mov.' : '🎞 Movimiento'}</button>
            <button class="btn" id="btn-acerca" type="button">Acerca de</button>
          </div>
        </header>

        <main class="workspace">
          <section class="panel notebook-panel collapsed" id="story-mount" aria-label="Libreta del detective"></section>

          <section class="panel terminal-monitor-panel steampunk-ide" aria-label="Monitor y Terminal SQL">
            <div class="ide-titlebar">
              <span id="right-panel-title" class="ide-title-text">╔═[ MYSQL-IDE v1.4 · PUERTO BRUMA ]═╗</span>
              <div style="display:flex; gap:5px; flex-wrap:wrap;">
                <button class="btn ide-btn" id="btn-reset-db" type="button" title="Reiniciar base de datos del nivel">[RST]</button>
                <button class="btn ide-btn ide-btn-run" id="btn-run-sql" type="button" title="Enter o Ctrl/Cmd+Enter para ejecutar; Shift+Enter para nueva línea">[ENTER] EJECUTAR</button>
                <button class="btn ide-btn ide-btn-next" id="btn-next-level" type="button" style="display:none;">[SIG →]</button>
              </div>
            </div>

            <div id="sql-panel-inner" style="display:flex; flex-direction:column; gap:6px; flex:1;">
              <div id="editor-host"></div>
              <div id="feedback-banner" class="feedback-banner" role="status" aria-live="polite"></div>
              <div id="results-wrap" class="results-wrap">
                <div class="results-meta">&gt; READY. Escribe SQL o <code>SHOW TABLES;</code> y pulsa ENTER.</div>
              </div>
            </div>
            <div id="sim-widget-host" style="display:none;"></div>
            <div class="ide-statusbar" aria-hidden="true">
              <span>SYS: SQL-WASM</span>
              <span>ENTER=RUN · SHIFT+ENTER=NL</span>
              <span>CRT: 60Hz</span>
            </div>
          </section>

          <aside class="postits-rack" id="postits-rack" aria-label="Post-its de pistas"></aside>
        </main>
      </div>

      <div class="scene-hover-tip" id="scene-hover-tip" aria-live="polite"></div>
      <div class="scene-hud-bar" id="scene-hud-bar" style="display:none;" aria-label="Controles de cámara 3D">
        <button class="btn" data-cam="overview" type="button">Vista general</button>
        <button class="btn btn-primary" data-cam="computer" type="button">Computadora (SQL)</button>
        <button class="btn" data-cam="corkboard" type="button">Tablero</button>
        <button class="btn" data-cam="cabinet" type="button">Archivero</button>
        <button class="btn" data-cam="museum" type="button">Maqueta Museo</button>
      </div>

      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-card">
          <div class="modal-head">
            <h2 id="modal-title"></h2>
            <button class="btn" id="btn-close-modal" type="button" aria-label="Cerrar">Cerrar</button>
          </div>
          <div id="modal-body"></div>
        </div>
      </div>
    `;

    this.progressPillEl = this.root.querySelector('#progress-pill')!;
    this.storyMountEl = this.root.querySelector('#story-mount')!;
    this.feedbackEl = this.root.querySelector('#feedback-banner')!;
    this.resultsEl = this.root.querySelector('#results-wrap')!;
    this.nextBtnEl = this.root.querySelector('#btn-next-level') as HTMLButtonElement;
    this.modalBackdropEl = this.root.querySelector('#modal-backdrop')!;
    this.modalTitleEl = this.root.querySelector('#modal-title')!;
    this.modalBodyEl = this.root.querySelector('#modal-body')!;

    const editorHost = this.root.querySelector('#editor-host') as HTMLElement;
    this.editor = new SqlEditorPanel(editorHost, () => this.handleRunSql());

    this.root.querySelector('#btn-run-sql')!.addEventListener('click', () => this.handleRunSql());
    this.root.querySelector('#btn-reset-db')!.addEventListener('click', () => this.resetCurrentDb());
    this.nextBtnEl.addEventListener('click', () => this.goToNextLevel());
    this.progressPillEl.addEventListener('click', () => this.openCaseFolder());

    this.root.querySelector('#btn-mastery')!.addEventListener('click', () => this.openMastery());
    this.root.querySelector('#btn-archivero')!.addEventListener('click', () => this.openArchivero());
    this.root.querySelector('#btn-tablero')!.addEventListener('click', () => this.openTablero());
    this.root.querySelector('#btn-acerca')!.addEventListener('click', () => this.openAcerca());
    this.root.querySelector('#btn-close-modal')!.addEventListener('click', () => this.closeModal());
    this.modalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.modalBackdropEl) this.closeModal();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.modalBackdropEl.classList.contains('open')) {
          this.closeModal();
        } else if (this.root.querySelector('#app-shell-root')?.classList.contains('notebook-reading')) {
          this.toggleNotebook(false);
        }
      }
    });

    const notebookBtn = this.root.querySelector('#btn-notebook') as HTMLButtonElement;
    notebookBtn.addEventListener('click', () => this.toggleNotebook());

    const toggle3dBtn = this.root.querySelector('#btn-toggle-3d') as HTMLButtonElement;
    toggle3dBtn.addEventListener('click', () => {
      const shellEl = this.root.querySelector('#app-shell-root')!;
      const isOffice = !shellEl.classList.contains('office-view');
      this.setOfficeView(isOffice);
    });

    const muteBtn = this.root.querySelector('#btn-mute') as HTMLButtonElement;
    muteBtn.addEventListener('click', () => {
      this.progress.muted = !this.progress.muted;
      saveProgress(this.progress);
      muteBtn.setAttribute('aria-pressed', String(this.progress.muted));
      muteBtn.textContent = this.progress.muted ? '🔇 Silencio' : '🔊 Música/Lluvia';
      this.callbacks.onMuteChanged?.(this.progress.muted);
    });

    const motionBtn = this.root.querySelector('#btn-motion') as HTMLButtonElement;
    motionBtn.addEventListener('click', () => {
      this.progress.reducedMotion = !this.progress.reducedMotion;
      saveProgress(this.progress);
      motionBtn.setAttribute('aria-pressed', String(this.progress.reducedMotion));
      motionBtn.textContent = this.progress.reducedMotion ? '⏸ Sin mov.' : '🎞 Movimiento';
      this.callbacks.onReducedMotionChanged?.(this.progress.reducedMotion);
    });

    this.root.querySelectorAll<HTMLButtonElement>('#scene-hud-bar [data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cam = btn.dataset.cam as 'overview' | 'computer' | 'corkboard' | 'cabinet' | 'museum';
        this.callbacks.onFocusCamera?.(cam);
        if (cam === 'computer') this.setOfficeView(false);
        if (cam === 'corkboard') this.openTablero();
        if (cam === 'cabinet') this.openArchivero();
      });
    });

    this.loadLevel(this.progress.currentLevelId);
  }

  public getProgress(): PlayerProgress {
    return this.progress;
  }

  public toggleNotebook(forceOpen?: boolean): void {
    const nb = this.storyMountEl;
    const shellEl = this.root.querySelector('#app-shell-root');
    const btn = this.root.querySelector('#btn-notebook') as HTMLButtonElement | null;
    if (!nb || !btn || !shellEl) return;

    const shouldOpen = forceOpen !== undefined ? forceOpen : nb.classList.contains('collapsed');
    nb.classList.toggle('collapsed', !shouldOpen);
    shellEl.classList.toggle('notebook-reading', shouldOpen);
    btn.setAttribute('aria-pressed', String(shouldOpen));
    btn.textContent = shouldOpen ? '💻 Volver a la PC' : '📓 Asomarse a la libreta';

    if (shouldOpen) {
      shellEl.classList.remove('office-view');
      const hudBar = this.root.querySelector('#scene-hud-bar') as HTMLElement | null;
      if (hudBar) hudBar.style.display = 'none';
      this.callbacks.onFocusCamera?.('notebook');
    } else {
      this.callbacks.onFocusCamera?.('computer');
      this.editor?.focus();
    }
  }

  public revealNextHint(): void {
    const level = this.getCurrentLevel();
    const current = this.progress.unlockedHints[level.id] ?? 0;
    if (current < 3) {
      this.progress.unlockedHints[level.id] = current + 1;
      saveProgress(this.progress);
      this.renderStoryPanel(level);
    }
    this.setOfficeView(false);
  }

  public syncMonitorScreenRect(rect: {
    left: number;
    top: number;
    width: number;
    height: number;
    visible: boolean;
  }): void {
    const monitorEl = this.root.querySelector('.terminal-monitor-panel') as HTMLElement | null;
    const notebookEl = this.root.querySelector('.notebook-panel') as HTMLElement | null;
    const postitsEl = this.root.querySelector('.postits-rack') as HTMLElement | null;
    if (!monitorEl || !notebookEl || !postitsEl) return;

    const isDesktop = window.innerWidth > 900;
    const shellEl = this.root.querySelector('#app-shell-root');
    const isOfficeMode = shellEl?.classList.contains('office-view') ?? false;

    if (!isDesktop || isOfficeMode || !rect.visible) {
      monitorEl.style.position = '';
      monitorEl.style.left = '';
      monitorEl.style.top = '';
      monitorEl.style.width = '';
      monitorEl.style.height = '';
      notebookEl.style.position = '';
      notebookEl.style.left = '';
      notebookEl.style.top = '';
      notebookEl.style.width = '';
      postitsEl.style.position = '';
      postitsEl.style.left = '';
      postitsEl.style.top = '';
      postitsEl.style.width = '';
      return;
    }

    // Pixel-locked inside the physical 3D CRT monitor glass
    monitorEl.style.position = 'fixed';
    monitorEl.style.left = `${Math.round(rect.left)}px`;
    monitorEl.style.top = `${Math.round(rect.top)}px`;
    monitorEl.style.width = `${Math.round(rect.width)}px`;
    monitorEl.style.height = `${Math.round(rect.height)}px`;
    monitorEl.style.maxHeight = `${Math.round(rect.height)}px`;

    // Detective notebook neatly on the left of the CRT monitor
    const leftAvail = Math.max(210, Math.round(rect.left - 34));
    notebookEl.style.position = 'fixed';
    notebookEl.style.left = '14px';
    notebookEl.style.top = `${Math.max(106, Math.round(rect.top))}px`;
    notebookEl.style.width = `${Math.min(300, leftAvail)}px`;
    notebookEl.style.maxHeight = `${Math.max(260, Math.round(window.innerHeight - Math.max(106, rect.top) - 16))}px`;

    // Sticky Post-its hugging the right edge of the CRT monitor bezel
    const rightX = Math.round(rect.left + rect.width + 24);
    const rightAvail = Math.max(165, Math.round(window.innerWidth - rightX - 14));
    postitsEl.style.position = 'fixed';
    postitsEl.style.left = `${rightX}px`;
    postitsEl.style.top = `${Math.max(106, Math.round(rect.top))}px`;
    postitsEl.style.width = `${Math.min(220, rightAvail)}px`;
  }

  public setOfficeView(officeMode: boolean): void {
    const shellEl = this.root.querySelector('#app-shell-root');
    const hudBar = this.root.querySelector('#scene-hud-bar') as HTMLElement | null;
    const toggleBtn = this.root.querySelector('#btn-toggle-3d') as HTMLButtonElement | null;
    if (!shellEl || !hudBar || !toggleBtn) return;

    shellEl.classList.toggle('office-view', officeMode);
    hudBar.style.display = officeMode ? 'flex' : 'none';
    toggleBtn.textContent = officeMode ? 'Volver al Editor SQL' : 'Oficina 3D';
    this.callbacks.onFocusCamera?.(officeMode ? 'overview' : 'computer');
  }

  public setHoverTip(label: string | null): void {
    const tip = this.root.querySelector('#scene-hover-tip');
    if (!tip) return;
    if (label) {
      tip.textContent = label;
      tip.classList.add('visible');
    } else {
      tip.classList.remove('visible');
    }
  }

  public getCurrentLevel(): LevelDefinition {
    return this.levels.find((l) => l.id === this.progress.currentLevelId) ?? this.levels[0];
  }

  public loadLevel(levelId: string): void {
    const level = this.levels.find((l) => l.id === levelId) ?? this.levels[0];
    this.progress.currentLevelId = level.id;
    saveProgress(this.progress);

    this.playerEngine.reset({ prepSql: level.prepSql ?? '', mode: level.mode });
    this.refEngine.reset({ prepSql: level.prepSql ?? '', mode: level.mode });

    this.editor.setValue(level.starterSql ?? '');
    this.clearFeedback();
    this.resultsEl.innerHTML =
      '<div class="results-meta">Base lista para este nivel. Escribe tu consulta y pulsa Ejecutar (Ctrl/Cmd+Enter).</div>';
    this.nextBtnEl.style.display = this.progress.completedLevels.includes(level.id)
      ? 'inline-block'
      : 'none';

    const sqlInner = this.root.querySelector('#sql-panel-inner') as HTMLElement;
    const simHost = this.root.querySelector('#sim-widget-host') as HTMLElement;
    const runBtn = this.root.querySelector('#btn-run-sql') as HTMLButtonElement;
    const resetBtn = this.root.querySelector('#btn-reset-db') as HTMLButtonElement;
    const rightTitle = this.root.querySelector('#right-panel-title') as HTMLElement;

    if (level.kind === 'simulated') {
      sqlInner.style.display = 'none';
      simHost.style.display = 'block';
      runBtn.style.display = 'none';
      resetBtn.style.display = 'none';
      rightTitle.textContent = `Actividad interactiva simulada · ${level.code}`;
      renderSimulatedWidget(
        simHost,
        level,
        {
          onSolved: (msg) => {
            this.markLevelCompleted(level);
            this.nextBtnEl.style.display = 'inline-block';
            const banner = document.createElement('div');
            banner.className = 'feedback-banner visible ok';
            banner.style.marginTop = '10px';
            banner.textContent = `${msg} Evidencia añadida al tablero: «${level.evidence.title}».`;
            simHost.querySelector('.feedback-banner')?.remove();
            simHost.appendChild(banner);
          },
          onError: (msg) => {
            const banner = document.createElement('div');
            banner.className = 'feedback-banner visible err';
            banner.style.marginTop = '10px';
            banner.textContent = msg;
            simHost.querySelector('.feedback-banner')?.remove();
            simHost.appendChild(banner);
          },
        },
        this.playerEngine,
      );
    } else {
      sqlInner.style.display = 'flex';
      simHost.style.display = 'none';
      simHost.innerHTML = '';
      runBtn.style.display = 'inline-block';
      resetBtn.style.display = 'inline-block';
      rightTitle.textContent =
        level.mode === 'readwrite'
          ? '╔═[ MYSQL-IDE v1.4 · LECTURA/ESCRITURA ]═╗'
          : '╔═[ MYSQL-IDE v1.4 · SOLO LECTURA ]═╗';
    }

    this.renderLevelStrip();
    this.renderStoryPanel(level);
    this.updateProgressPill();
    this.callbacks.onLevelChanged?.(level);
  }

  private resetCurrentDb(): void {
    const level = this.getCurrentLevel();
    this.playerEngine.reset({ prepSql: level.prepSql ?? '', mode: level.mode });
    this.showFeedback('warn', 'Base de datos reiniciada al estado inicial del nivel.');
  }

  private handleRunSql(): void {
    const level = this.getCurrentLevel();
    const sql = this.editor.getValue();

    // If Level 10 accusation is not solved yet, allow exploratory queries but remind to accuse first
    const needsAccusationFirst =
      level.kind === 'accusation' && level.accusation && !this.progress.accusationSolved[level.id];

    let result: QueryResult;
    try {
      result = this.playerEngine.execute(sql);
    } catch (err) {
      if (err instanceof MySqlCompatError) {
        this.showFeedback('err', `${err.message} — Pista: ${err.hint}`);
      } else {
        this.showFeedback('err', String(err));
      }
      return;
    }

    this.renderResults(result);

    // Exploratory commands (SHOW TABLES / DESCRIBE) don't fail the level
    if (
      result.executedStatements.length === 1 &&
      (result.executedStatements[0] === 'SHOW' || result.executedStatements[0] === 'DESCRIBE')
    ) {
      this.showFeedback('warn', 'Consulta de exploración ejecutada. Ahora escribe la consulta del objetivo.');
      return;
    }

    if (needsAccusationFirst) {
      this.showFeedback(
        'warn',
        'Consulta ejecutada. Primero señala en el panel izquierdo a la autora y al cómplice antes de entregar la prueba final.',
      );
      return;
    }

    const outcome = validateLevelExecution(level, this.playerEngine, this.refEngine, result);
    if (outcome.ok) {
      this.markLevelCompleted(level);
      this.showFeedback(
        'ok',
        `${outcome.feedback} Evidencia añadida al tablero: «${level.evidence.title}».`,
      );
      this.nextBtnEl.style.display = 'inline-block';
      if (level.id === '10') {
        this.openEpilogue();
      }
    } else {
      this.progress.failedAttempts[level.id] = (this.progress.failedAttempts[level.id] ?? 0) + 1;
      saveProgress(this.progress);
      this.showFeedback('err', outcome.feedback);
    }
  }

  private markLevelCompleted(level: LevelDefinition): void {
    const isNew = !this.progress.completedLevels.includes(level.id);
    if (isNew) {
      this.progress.completedLevels.push(level.id);
    }

    // Track mastery if solved without unlocking hints
    const hintsUsed = this.progress.unlockedHints[level.id] ?? 0;
    if (hintsUsed === 0) {
      const today = todayIsoDate();
      const dates = this.progress.masteryDates[level.concept] ?? [];
      if (!dates.includes(today)) {
        dates.push(today);
        this.progress.masteryDates[level.concept] = dates;
      }
    }

    saveProgress(this.progress);
    this.renderLevelStrip();
    this.updateProgressPill();
    if (isNew) {
      this.callbacks.onEvidenceUnlocked?.(level, this.progress.completedLevels.length);
    }
  }

  private goToNextLevel(): void {
    const idx = this.levels.findIndex((l) => l.id === this.progress.currentLevelId);
    if (idx >= 0 && idx + 1 < this.levels.length) {
      this.loadLevel(this.levels[idx + 1].id);
    } else {
      this.openEpilogue();
    }
  }

  private updateProgressPill(): void {
    this.progressPillEl.textContent = `📂 ${this.progress.completedLevels.length} / ${this.levels.length} resueltos`;
  }

  private renderLevelStrip(): void {
    // Replaced by the diegetic 3D Case Folder & notebook page navigation
  }

  private renderStoryPanel(level: LevelDefinition): void {
    const hintsShown = this.progress.unlockedHints[level.id] ?? 0;
    const isCompleted = this.progress.completedLevels.includes(level.id);
    const curIdx = this.levels.findIndex((l) => l.id === level.id);

    const accusationHtml =
      level.kind === 'accusation' && level.accusation
        ? this.buildAccusationHtml(level)
        : '';

    const tsqlHtml = level.tsqlNote
      ? `<div class="tsql-note"><strong>En SQL Server (T-SQL):</strong> ${escapeHtml(level.tsqlNote)}</div>`
      : '';

    const hintsListHtml = level.hints
      .slice(0, hintsShown)
      .map(
        (h, i) => `<div class="hint-card"><strong>Pista ${i + 1}:</strong> ${escapeHtml(h)}</div>`,
      )
      .join('');

    const hintBtnHtml =
      hintsShown < 3
        ? `<button type="button" class="btn btn-amber" id="btn-unlock-hint">Mostrar pista ${hintsShown + 1} de 3</button>`
        : '<span style="font-size:0.8rem; color:var(--text-muted);">Has desbloqueado las 3 pistas de este nivel.</span>';

    this.storyMountEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; border-bottom:1px dashed rgba(74,53,32,0.35); padding-bottom:8px;">
        <div style="display:flex; gap:4px; align-items:center;">
          <button type="button" class="btn" id="nb-prev" style="padding:4px 8px; font-size:0.75rem;" ${curIdx <= 0 ? 'disabled' : ''}>← Ant.</button>
          <button type="button" class="btn btn-amber" id="nb-folder" style="padding:4px 8px; font-size:0.75rem;">📂 Expediente (${curIdx + 1}/${this.levels.length})</button>
          <button type="button" class="btn" id="nb-next" style="padding:4px 8px; font-size:0.75rem;" ${curIdx >= this.levels.length - 1 ? 'disabled' : ''}>Sig. →</button>
        </div>
        <button type="button" class="btn btn-primary" id="nb-back-pc" style="padding:4px 10px; font-size:0.76rem;">💻 Volver a la PC (Esc)</button>
      </div>

      <div class="level-header">
        <div>
          <span class="level-tag">Capítulo ${level.chapter} · ${escapeHtml(level.code)} · ${escapeHtml(level.concept)}</span>
          <h2 class="level-title">${escapeHtml(level.title)}</h2>
        </div>
        ${isCompleted ? '<span class="progress-pill">Completado</span>' : ''}
      </div>

      ${level.simulated ? '<span class="sim-badge">Nivel simulado (sin servidor real)</span>' : ''}

      <div class="dialogue-box">${escapeHtml(level.dialogue)}</div>

      <div class="objective-box">
        <strong>Objetivo</strong>
        <div>${escapeHtml(level.objective)}</div>
      </div>

      ${accusationHtml}

      <details class="lesson-box" open>
        <summary>Mini lección: ${escapeHtml(level.miniLesson.title)}</summary>
        <p style="margin:8px 0 4px;">${escapeHtml(level.miniLesson.explanation)}</p>
        ${level.miniLesson.diagram ? `<pre class="lesson-code" style="color:var(--amber);">${escapeHtml(level.miniLesson.diagram)}</pre>` : ''}
        <pre class="lesson-code">${escapeHtml(level.miniLesson.exampleSql)}</pre>
        <small style="color:var(--text-muted);">${escapeHtml(level.miniLesson.exampleCaption)}</small>
      </details>

      ${tsqlHtml}

      <div class="hints-area">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="font-size:0.85rem; color:var(--amber);">Pistas progresivas</strong>
          ${hintBtnHtml}
        </div>
        ${hintsListHtml}
      </div>
    `;

    this.storyMountEl.querySelector('#nb-prev')?.addEventListener('click', () => {
      if (curIdx > 0) this.loadLevel(this.levels[curIdx - 1].id);
    });
    this.storyMountEl.querySelector('#nb-next')?.addEventListener('click', () => {
      if (curIdx < this.levels.length - 1) this.loadLevel(this.levels[curIdx + 1].id);
    });
    this.storyMountEl.querySelector('#nb-folder')?.addEventListener('click', () => {
      this.openCaseFolder();
    });
    this.storyMountEl.querySelector('#nb-back-pc')?.addEventListener('click', () => {
      this.toggleNotebook(false);
    });

    const unlockHintBtn = this.storyMountEl.querySelector('#btn-unlock-hint');
    if (unlockHintBtn) {
      unlockHintBtn.addEventListener('click', () => this.revealNextHint());
    }

    this.renderPostIts(level);

    const accuseBtn = this.storyMountEl.querySelector('#btn-submit-accusation');
    if (accuseBtn && level.accusation) {
      accuseBtn.addEventListener('click', () => {
        const culpritSel = this.storyMountEl.querySelector('#sel-culprit') as HTMLSelectElement;
        const accompliceSel = this.storyMountEl.querySelector('#sel-accomplice') as HTMLSelectElement;
        const feedbackAcc = this.storyMountEl.querySelector('#accuse-feedback')!;
        if (
          culpritSel.value === level.accusation!.culpritName &&
          accompliceSel.value === level.accusation!.accompliceName
        ) {
          this.progress.accusationSolved[level.id] = true;
          saveProgress(this.progress);
          this.renderStoryPanel(level);
          this.showFeedback(
            'ok',
            '¡Acusación confirmada! Ahora escribe la consulta SQL final para entregar las pruebas al juez.',
          );
        } else {
          feedbackAcc.textContent =
            'Esa combinación no coincide con las pruebas del tablero. Revisa quién entró a la Bóveda a las 22:17 y quién llamó y estuvo en el Cuarto de cámaras.';
        }
      });
    }
  }

  private renderPostIts(level: LevelDefinition): void {
    const rack = this.root.querySelector('#postits-rack');
    if (!rack) return;
    const unlocked = this.progress.unlockedHints[level.id] ?? 0;
    rack.innerHTML = level.hints
      .map((hint, idx) => {
        const isUnlocked = idx < unlocked;
        const body = isUnlocked
          ? escapeHtml(hint)
          : 'Haz clic para despegar esta pista del monitor.';
        return `
          <button type="button" class="postit-note postit-${idx} ${isUnlocked ? '' : 'locked'}" data-postit="${idx}">
            <strong>📌 Post-it · Pista ${idx + 1}</strong>
            <span>${body}</span>
          </button>
        `;
      })
      .join('');

    rack.querySelectorAll<HTMLButtonElement>('[data-postit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.postit ?? 0);
        const current = this.progress.unlockedHints[level.id] ?? 0;
        if (idx >= current) {
          this.progress.unlockedHints[level.id] = Math.min(3, idx + 1);
          saveProgress(this.progress);
          this.renderStoryPanel(level);
        }
      });
    });
  }

  private buildAccusationHtml(level: LevelDefinition): string {
    const solved = Boolean(this.progress.accusationSolved[level.id]);
    if (solved) {
      return `
        <div class="accusation-box" style="border-color: var(--jade);">
          <strong style="color:var(--jade);">✓ Acusación registrada en el tablero</strong>
          <div style="font-size:0.86rem;">Autora: <strong>${escapeHtml(level.accusation!.culpritName)}</strong> · Cómplice: <strong>${escapeHtml(level.accusation!.accompliceName)}</strong>. Ahora ejecuta la consulta SQL que lo demuestra.</div>
        </div>
      `;
    }
    const opts = SUSPECT_NAMES.map(
      (n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`,
    ).join('');
    return `
      <div class="accusation-box">
        <strong style="color:var(--amber);">Paso 1: Señala a los responsables</strong>
        <div style="font-size:0.84rem;">${escapeHtml(level.accusation!.prompt)}</div>
        <label>Autora del robo (entró a la Bóveda)
          <select id="sel-culprit"><option value="">-- Elige un empleado --</option>${opts}</select>
        </label>
        <label>Cómplice (Cuarto de cámaras y llamadas)
          <select id="sel-accomplice"><option value="">-- Elige un empleado --</option>${opts}</select>
        </label>
        <button type="button" class="btn btn-amber" id="btn-submit-accusation">Confirmar acusación</button>
        <div id="accuse-feedback" style="color:var(--danger); font-size:0.82rem;"></div>
      </div>
    `;
  }

  private renderResults(res: QueryResult): void {
    if (res.columns.length === 0) {
      this.resultsEl.innerHTML = `<div class="results-meta">${escapeHtml(res.notice ?? 'Instrucción ejecutada sin filas devueltas.')}</div>`;
      return;
    }

    const head = res.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
    const rowsHtml = res.rows
      .map(
        (row) =>
          `<tr>${row
            .map((cell) =>
              cell === null
                ? '<td><span class="null-val">NULL</span></td>'
                : `<td>${escapeHtml(String(cell))}</td>`,
            )
            .join('')}</tr>`,
      )
      .join('');

    const truncNote = res.truncated ? ` (mostrando las primeras 200 de ${res.totalRows})` : '';
    this.resultsEl.innerHTML = `
      <div class="results-meta">Resultado: ${res.totalRows} fila(s)${truncNote}</div>
      <table class="sql-table">
        <thead><tr>${head}</tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  private showFeedback(type: 'ok' | 'err' | 'warn', message: string): void {
    this.feedbackEl.className = `feedback-banner visible ${type}`;
    this.feedbackEl.textContent = message;
  }

  private clearFeedback(): void {
    this.feedbackEl.className = 'feedback-banner';
    this.feedbackEl.textContent = '';
  }

  public openCaseFolder(): void {
    const chapterTitles: Record<number, string> = {
      0: 'Nivel 0 — Fundamentos de bases de datos',
      1: 'Capítulo 1 — El Jaguar de Jade (y puentes P1–P5)',
      2: 'Capítulo 2 — El expediente (DML y transacciones)',
      3: 'Capítulo 3 — El archivo nuevo (diseño y CTE)',
      4: 'Capítulo 4 — El sistema lento (rendimiento y código reutilizable)',
      5: 'Capítulo 5 — La fortaleza (seguridad, auditoría y BI)',
      6: 'Capítulo 6 — Maestría (ventanas, correlacionadas y recursividad)',
    };

    this.modalTitleEl.textContent = `Expediente de Casos (${this.progress.completedLevels.length} / ${this.levels.length} resueltos)`;
    const chapters = Array.from(new Set(this.levels.map((l) => l.chapter))).sort((a, b) => a - b);

    const sectionsHtml = chapters
      .map((ch) => {
        const chLevels = this.levels.filter((l) => l.chapter === ch);
        const doneCount = chLevels.filter((l) => this.progress.completedLevels.includes(l.id)).length;
        const chips = chLevels
          .map((lvl) => {
            const active = lvl.id === this.progress.currentLevelId ? 'active' : '';
            const done = this.progress.completedLevels.includes(lvl.id) ? 'done' : '';
            const check = done ? '✓ ' : '';
            return `<button type="button" class="level-chip ${active} ${done}" data-folder-lvl="${lvl.id}">${check}${lvl.code} · ${escapeHtml(lvl.concept)}</button>`;
          })
          .join('');
        return `
          <div class="schema-card" style="margin-bottom:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <h3 style="margin:0;">${escapeHtml(chapterTitles[ch] ?? `Capítulo ${ch}`)}</h3>
              <span style="font-size:0.78rem; color:var(--amber);">${doneCount}/${chLevels.length}</span>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px;">${chips}</div>
          </div>
        `;
      })
      .join('');

    this.modalBodyEl.innerHTML = sectionsHtml;
    this.modalBodyEl.querySelectorAll<HTMLButtonElement>('[data-folder-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.folderLvl) {
          this.loadLevel(btn.dataset.folderLvl);
          this.closeModal();
          this.setOfficeView(false);
        }
      });
    });
    this.modalBackdropEl.classList.add('open');
  }

  public openMastery(): void {
    this.modalTitleEl.textContent = 'Ruta de Dominio · Exámenes · Modo Libre · MySQL Real';
    this.modalBodyEl.innerHTML = '<p style="color:var(--text-muted);">Cargando módulos de dominio...</p>';
    this.modalBackdropEl.classList.add('open');
    void renderMasteryModal(this.modalBodyEl, this.progress, 'skills');
  }

  public openArchivero(): void {
    this.modalTitleEl.textContent = 'Archivero — Esquema de tablas y glosario MySQL';
    const tablesHtml = SCHEMA_DOCS.map(
      (t) => `
      <div class="schema-card">
        <h3>${escapeHtml(t.table)}</h3>
        <ul>${t.cols.map((c) => `<li><code>${escapeHtml(c)}</code></li>`).join('')}</ul>
      </div>
    `,
    ).join('');
    const glossaryHtml = GLOSSARY.map(
      ([term, desc]) =>
        `<tr><td><code>${escapeHtml(term)}</code></td><td>${escapeHtml(desc)}</td></tr>`,
    ).join('');
    this.modalBodyEl.innerHTML = `
      <p style="margin-top:0; color:var(--text-muted); font-size:0.88rem;">También puedes consultar el esquema en cualquier momento con <code>SHOW TABLES;</code> y <code>DESCRIBE tabla;</code>.</p>
      <div class="schema-grid">${tablesHtml}</div>
      <h3 style="margin:16px 0 8px; color:var(--amber); font-size:0.95rem;">Glosario rápido</h3>
      <table class="sql-table"><tbody>${glossaryHtml}</tbody></table>
    `;
    this.openModal('archivero');
  }

  public openTablero(): void {
    this.modalTitleEl.textContent = 'Tablero de evidencias — Caso Jaguar de Jade';
    const unlocked = this.levels.filter((l) => this.progress.completedLevels.includes(l.id));
    if (unlocked.length === 0) {
      this.modalBodyEl.innerHTML =
        '<p style="color:var(--text-muted);">Aún no has añadido evidencias al tablero. Resuelve el Nivel 1 para clavar tu primera ficha.</p>';
    } else {
      const cards = unlocked
        .map(
          (l) => `
        <div class="evidence-card">
          <h3>${escapeHtml(l.code)} · ${escapeHtml(l.evidence.title)}</h3>
          <p style="margin:0; color:#dce6f4;">${escapeHtml(l.evidence.detail)}</p>
        </div>
      `,
        )
        .join('');
      this.modalBodyEl.innerHTML = `<div class="evidence-grid">${cards}</div>`;
    }
    this.openModal('tablero');
  }

  public openAcerca(): void {
    this.modalTitleEl.textContent = 'Acerca de Detective SQL: El Jaguar de Jade';
    this.modalBodyEl.innerHTML = `
      <p><strong>Aviso importante:</strong> Este juego utiliza una <strong>simulación de MySQL</strong> ejecutada 100% en tu navegador mediante <code>sql.js</code> (SQLite en WebAssembly) y una capa de compatibilidad (<code>SHOW TABLES</code>, <code>DESCRIBE</code>, funciones MySQL y división decimal). <strong>No es un servidor MySQL real.</strong></p>
      <p>Tu progreso se guarda localmente en <code>localStorage</code>. No requiere backend ni cuentas externas.</p>
      <div style="margin-top:16px; display:flex; gap:10px;">
        <button type="button" class="btn btn-danger" id="btn-wipe-progress">Reiniciar todo el progreso</button>
      </div>
    `;
    this.modalBodyEl.querySelector('#btn-wipe-progress')?.addEventListener('click', () => {
      this.progress = resetProgress();
      this.closeModal();
      this.loadLevel(this.levels[0].id);
    });
    this.openModal('acerca');
  }

  public openEpilogue(): void {
    this.modalTitleEl.textContent = CHAPTER_1_EPILOGUE.title;
    this.modalBodyEl.innerHTML = `
      <p style="font-size:0.95rem; line-height:1.6;">${escapeHtml(CHAPTER_1_EPILOGUE.summary)}</p>
      <h3 style="color:var(--amber); margin-top:18px; font-size:0.95rem;">Créditos</h3>
      <ul style="color:var(--text-muted); font-size:0.86rem;">
        ${CHAPTER_1_EPILOGUE.credits.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
      </ul>
    `;
    this.openModal('epilogo');
  }

  private openModal(which: 'archivero' | 'tablero' | 'acerca' | 'epilogo'): void {
    this.modalBackdropEl.classList.add('open');
    this.callbacks.onOpenModal?.(which);
  }

  private closeModal(): void {
    this.modalBackdropEl.classList.remove('open');
    this.callbacks.onOpenModal?.(null);
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
