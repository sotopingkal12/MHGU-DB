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

function normalizeWishlistItem(raw: unknown, idx: number): WishlistItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const title = String(o.title ?? o.name ?? o.label ?? '').trim();
  if (!title) return null;
  const rawType = String(o.type ?? 'item');
  const type: WishlistItem['type'] =
    rawType === 'weapon' || rawType === 'armor' || rawType === 'deco' ? rawType : 'item';
  const rawMats = Array.isArray(o.mats) ? o.mats : Array.isArray(o.materials) ? o.materials : [];
  const mats: string[] = rawMats
    .map((m) => {
      if (typeof m === 'string') return m.trim();
      if (m && typeof m === 'object') {
        const mo = m as Record<string, unknown>;
        const n = String(mo.name ?? mo.n ?? '').trim();
        const q = Number(mo.qty ?? mo.q ?? 1) || 1;
        return n ? `${n} x${q}` : '';
      }
      return '';
    })
    .filter(Boolean);
  return {
    uid: String(o.uid ?? o.id ?? `${type}-${title.toLowerCase()}-${idx}`),
    type,
    title,
    sub: String(o.sub ?? o.cat ?? ''),
    mats,
  };
}

export function loadWishlist(): WishlistItem[] {
  const data = readJson<unknown>(KEYS.wishlist, []);
  if (!Array.isArray(data)) return [];
  const out: WishlistItem[] = [];
  for (let i = 0; i < data.length; i++) {
    const norm = normalizeWishlistItem(data[i], i);
    if (norm) out.push(norm);
  }
  return out;
}

export function saveWishlist(items: WishlistItem[]): void {
  writeJson(KEYS.wishlist, items);
}

export function loadMatDone(): Record<string, boolean> {
  const data = readJson<unknown>(KEYS.matDone, {});
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
    out[k] = Boolean(v);
  }
  return out;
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
  const empty = createEmptyBuild(fallbackCls);
  const data = readJson<Partial<BuildState> | null>(KEYS.activeBuild, null);
  if (!data || typeof data !== 'object') return empty;
  return {
    id: typeof data.id === 'string' ? data.id : empty.id,
    title: typeof data.title === 'string' ? data.title : empty.title,
    cls: data.cls === 'G' ? 'G' : 'B',
    weapon: data.weapon && typeof data.weapon === 'object' ? data.weapon : null,
    pieces: data.pieces && typeof data.pieces === 'object' ? data.pieces : {},
    charm:
      data.charm && typeof data.charm === 'object'
        ? {
            name: String(data.charm.name ?? 'Charm'),
            s1: String(data.charm.s1 ?? ''),
            v1: Number(data.charm.v1 ?? 0) || 0,
            s2: String(data.charm.s2 ?? ''),
            v2: Number(data.charm.v2 ?? 0) || 0,
            sl: Math.max(0, Math.min(3, Number(data.charm.sl ?? 0) || 0)),
          }
        : empty.charm,
    decos:
      data.decos && typeof data.decos === 'object'
        ? {
            weapon: Array.isArray(data.decos.weapon) ? data.decos.weapon : [],
            Head: Array.isArray(data.decos.Head) ? data.decos.Head : [],
            Chest: Array.isArray(data.decos.Chest) ? data.decos.Chest : [],
            Arms: Array.isArray(data.decos.Arms) ? data.decos.Arms : [],
            Waist: Array.isArray(data.decos.Waist) ? data.decos.Waist : [],
            Legs: Array.isArray(data.decos.Legs) ? data.decos.Legs : [],
            charm: Array.isArray(data.decos.charm) ? data.decos.charm : [],
          }
        : empty.decos,
    sharpnessPlus: data.sharpnessPlus === 1 || data.sharpnessPlus === 2 ? data.sharpnessPlus : 0,
  };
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
  const data = readJson<unknown>(KEYS.savedBuilds, []);
  if (!Array.isArray(data)) return [];
  return data.filter(
    (b): b is BuildState =>
      Boolean(b) && typeof b === 'object' && typeof (b as BuildState).id === 'string' && typeof (b as BuildState).decos === 'object',
  );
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
