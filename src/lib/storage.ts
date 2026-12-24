import type { BuildState, LangId, ThemeId, WishlistItem } from '../types/mhgu';
import { createEmptyBuild } from './mhguMath';

const KEYS = {
  theme: 'mhgu_guild_theme',
  lang: 'mhgu_guild_lang',
  wishlist: 'mhgu_guild_wishlist',
  matDone: 'mhgu_guild_matdone',
  buildClass: 'mhgu_build_class',
  activeBuild: 'mhgu_active_build_v2',
  savedBuilds: 'mhgu_saved_builds_v2',
  lessonsDone: 'mhgu_lessons_done_v2',
  examScore: 'mhgu_exam_score_v2',
} as const;

export function normalizeTheme(raw: string | null | undefined): ThemeId {
  if (raw === 'station' || raw === 'ibm' || raw === 'crt') return raw;
  if (raw === 'sepia') return 'ibm';
  if (raw === 'amoled' || raw === 'dark') return 'crt';
  return 'station';
}

export function loadTheme(): ThemeId {
  try {
    return normalizeTheme(localStorage.getItem(KEYS.theme));
  } catch {
    return 'station';
  }
}

export function saveTheme(theme: ThemeId): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore storage quota errors
  }
}

export function loadLang(): LangId {
  try {
    const v = localStorage.getItem(KEYS.lang);
    return v === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
}

export function saveLang(lang: LangId): void {
  try {
    localStorage.setItem(KEYS.lang, lang);
  } catch {
    // ignore
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

export function loadWishlist(): WishlistItem[] {
  const data = readJson<WishlistItem[]>(KEYS.wishlist, []);
  return Array.isArray(data) ? data : [];
}

export function saveWishlist(items: WishlistItem[]): void {
  writeJson(KEYS.wishlist, items);
}

export function loadMatDone(): Record<string, boolean> {
  const data = readJson<Record<string, boolean>>(KEYS.matDone, {});
  return data && typeof data === 'object' ? data : {};
}

export function saveMatDone(map: Record<string, boolean>): void {
  writeJson(KEYS.matDone, map);
}

export function loadActiveBuild(): BuildState {
  const fallbackCls = (() => {
    try {
      return localStorage.getItem(KEYS.buildClass) === 'G' ? 'G' : 'B';
    } catch {
      return 'B';
    }
  })();
  const data = readJson<BuildState | null>(KEYS.activeBuild, null);
  if (data && data.pieces && data.decos && data.charm) {
    return data;
  }
  return createEmptyBuild(fallbackCls);
}

export function saveActiveBuild(b: BuildState): void {
  writeJson(KEYS.activeBuild, b);
  try {
    localStorage.setItem(KEYS.buildClass, b.cls);
  } catch {
    // ignore
  }
}

export function loadSavedBuilds(): BuildState[] {
  const data = readJson<BuildState[]>(KEYS.savedBuilds, []);
  return Array.isArray(data) ? data : [];
}

export function saveSavedBuilds(list: BuildState[]): void {
  writeJson(KEYS.savedBuilds, list);
}

export function loadLessonsDone(): Record<string, boolean> {
  const data = readJson<Record<string, boolean>>(KEYS.lessonsDone, {});
  return data && typeof data === 'object' ? data : {};
}

export function saveLessonsDone(map: Record<string, boolean>): void {
  writeJson(KEYS.lessonsDone, map);
}

export function loadExamBest(): { score: number; total: number } | null {
  return readJson<{ score: number; total: number } | null>(KEYS.examScore, null);
}

export function saveExamBest(score: number, total: number): void {
  writeJson(KEYS.examScore, { score, total });
}

export interface BackupPayload {
  app: 'MHGU Desk';
  version: 2;
  exportedAt: string;
  theme: ThemeId;
  lang: LangId;
  wishlist: WishlistItem[];
  matDone: Record<string, boolean>;
  activeBuild: BuildState;
  savedBuilds: BuildState[];
  lessonsDone: Record<string, boolean>;
}

export function createBackupJson(state: Omit<BackupPayload, 'app' | 'version' | 'exportedAt'>): string {
  const payload: BackupPayload = {
    app: 'MHGU Desk',
    version: 2,
    exportedAt: new Date().toISOString(),
    ...state,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(raw: string): BackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.wishlist) && !parsed.activeBuild && !Array.isArray(parsed.savedBuilds)) {
      return null;
    }
    return {
      app: 'MHGU Desk',
      version: 2,
      exportedAt: parsed.exportedAt || new Date().toISOString(),
      theme: normalizeTheme(parsed.theme),
      lang: parsed.lang === 'en' ? 'en' : 'id',
      wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : [],
      matDone: parsed.matDone && typeof parsed.matDone === 'object' ? parsed.matDone : {},
      activeBuild: parsed.activeBuild && parsed.activeBuild.decos ? parsed.activeBuild : createEmptyBuild('B'),
      savedBuilds: Array.isArray(parsed.savedBuilds) ? parsed.savedBuilds : [],
      lessonsDone: parsed.lessonsDone && typeof parsed.lessonsDone === 'object' ? parsed.lessonsDone : {},
    };
  } catch {
    return null;
  }
}
