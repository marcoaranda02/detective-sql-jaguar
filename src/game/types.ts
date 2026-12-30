import type { DbMode } from '../db/mysql';

export type LevelKind =
  | 'query'
  | 'state'
  | 'explain'
  | 'accusation'
  | 'simulated'
  | 'level_zero';

export interface MiniLesson {
  title: string;
  explanation: string;
  /** Example query using a DIFFERENT dataset (never giving away the level answer). */
  exampleSql: string;
  exampleCaption: string;
  /** Optional visual diagram (e.g., LEFT JOIN Venn/table diagram in P3). */
  diagram?: string;
}

export interface EvidenceCard {
  id: string;
  title: string;
  detail: string;
  /** Museum room ID (1..5) to highlight in the 3D diorama. */
  roomId?: number;
}

export interface AccusationConfig {
  culpritName: string;
  accompliceName: string;
  prompt: string;
}

export interface LevelDefinition {
  id: string;
  chapter: number;
  order: number;
  code: string;
  concept: string;
  title: string;
  dialogue: string;
  miniLesson: MiniLesson;
  /** Note "En SQL Server (T-SQL)" for Chapters 2–5. */
  tsqlNote?: string;
  objective: string;
  hints: [string, string, string];
  evidence: EvidenceCard;
  mode: DbMode;
  kind: LevelKind;
  /** SQL executed before the level starts on a fresh DB copy. */
  prepSql?: string;
  /** Reference solution SQL (for query/state/explain/accusation). */
  solutionSql?: string;
  /** State verification SQL executed after player's DML/DDL. */
  checkSql?: string;
  /** True only when row order must match (e.g. Level 6 ORDER BY). */
  orderMatters?: boolean;
  /** Statements that must appear in executedStatements (e.g. A4 ROLLBACK, A5 SAVEPOINT). */
  requiredStatements?: string[];
  /** For EXPLAIN/index levels: substring expected in EXPLAIN QUERY PLAN. */
  expectedExplainMatch?: string;
  /** Query to run EXPLAIN QUERY PLAN on for checking index usage (e.g. C2/C3). */
  explainCheckQuery?: string;
  /** Custom DB constraint validator identifier (e.g. 'b2_piezas_constraints', 'd3_audit_trigger'). */
  customValidator?: string;
  /** Accusation config (Level 10 / Final Exam). */
  accusation?: AccusationConfig;
  /** Marks simulated levels (must be shown explicitly in UI). */
  simulated?: boolean;
  /** Wrong query used in automated negative tests. */
  wrongQueryForTest?: string;
  /** Starter SQL shown in editor if any. */
  starterSql?: string;
}

export interface ValidationOutcome {
  ok: boolean;
  reason:
    | 'ok'
    | 'hardcoded'
    | 'columns'
    | 'extra_rows'
    | 'missing_rows'
    | 'values'
    | 'order'
    | 'missing_statement'
    | 'explain_mismatch'
    | 'constraint_failed';
  feedback: string;
}

export interface QueryHistoryItem {
  id: string;
  sql: string;
  timestamp: string;
  levelCode: string;
  rowCount: number;
  columns: string[];
  previewRows: string[][];
  status: 'ok' | 'err';
}

export interface SavedPrintout {
  id: string;
  title: string;
  sql: string;
  timestamp: string;
  levelCode: string;
  columns: string[];
  rows: string[][];
}

export type MusicTrackId = 'rain' | 'midnight' | 'vault';

export interface PlayerProgress {
  completedLevels: string[];
  currentLevelId: string;
  unlockedHints: Record<string, number>;
  accusationSolved: Record<string, boolean>;
  /** Concept mastery: concept -> ISO dates (YYYY-MM-DD) when solved without hints. */
  masteryDates: Record<string, string[]>;
  /** Variant completions: levelId -> completed variant indices */
  completedVariants: Record<string, number[]>;
  /** Failed level IDs prioritized for daily cold cases. */
  failedAttempts: Record<string, number>;
  /** Chapter exam scores: chapter -> best percentage (0..100). */
  examScores: Record<number, number>;
  /** Executed SQL query history (newest first). */
  queryHistory: QueryHistoryItem[];
  /** Physical printouts collected from the 3D printer and stored in the 3D briefcase. */
  portfolioPrintouts: SavedPrintout[];
  /** Best score earned per level (0..100, reduced by hints unlocked). */
  levelScores: Record<string, number>;
  noirBwMode: boolean;
  musicTrack: MusicTrackId;
  musicVolume: number;
  muted: boolean;
  reducedMotion: boolean;
}
