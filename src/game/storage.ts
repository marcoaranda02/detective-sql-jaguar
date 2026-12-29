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
