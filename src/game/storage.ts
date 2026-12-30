import type { PlayerProgress } from './types';

const STORAGE_KEY = 'detective-sql-jaguar-progress-v1';

export function defaultProgress(): PlayerProgress {
  return {
    completedLevels: [],
    currentLevelId: '1',
    unlockedHints: {},
    accusationSolved: {},
    masteryDates: {},
    completedVariants: {},
    failedAttempts: {},
    examScores: {},
    queryHistory: [],
    portfolioPrintouts: [],
    levelScores: {},
    noirBwMode: false,
    musicTrack: 'rain',
    musicVolume: 0.36,
    muted: false,
    reducedMotion:
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  };
}

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined' || !window.localStorage) {
    return defaultProgress();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return { ...defaultProgress(), ...parsed };
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProgress(): PlayerProgress {
  const fresh = defaultProgress();
  saveProgress(fresh);
  return fresh;
}

export function todayIsoDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const HINT_PENALTIES: readonly [number, number, number] = [15, 25, 35];

/**
 * Computes score (25..100) for a level based on how many progressive hints were unlocked.
 * 0 hints = 100 pts, 1 hint = 85 pts, 2 hints = 60 pts, 3 hints = 25 pts.
 */
export function calculateLevelScore(hintsUsed: number): number {
  let score = 100;
  for (let i = 0; i < Math.min(3, Math.max(0, hintsUsed)); i++) {
    score -= HINT_PENALTIES[i];
  }
  return Math.max(25, score);
}

export function getTotalScore(progress: PlayerProgress): number {
  return Object.values(progress.levelScores ?? {}).reduce((sum, pts) => sum + pts, 0);
}

