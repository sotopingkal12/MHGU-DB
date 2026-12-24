import type {
  ArmorPart,
  ArmorSetTuple,
  BuildSlotKey,
  BuildState,
  DecoTuple,
  EquippedArmorPiece,
  SkillLevelTuple,
  SkillRecord,
} from '../types/mhgu';

export const ARMOR_PARTS: ArmorPart[] = ['Head', 'Chest', 'Arms', 'Waist', 'Legs'];

export const SHARPNESS_COLORS = [
  '#b82626', // Red
  '#d46b1a', // Orange
  '#c9b326', // Yellow
  '#3e9c4a', // Green
  '#2c6ec4', // Blue
  '#e4e8ee', // White
  '#9c57d8', // Purple
] as const;

export const SHARPNESS_NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'White', 'Purple'] as const;

export const SHARPNESS_MULT: Record<string, number> = {
  Red: 0.5,
  Orange: 0.75,
  Yellow: 1.0,
  Green: 1.05,
  Blue: 1.2,
  White: 1.32,
  Purple: 1.39,
};

export const SLOT_GLYPH = ['―――', '◯――', '◯◯―', '◯◯◯'] as const;

export function formatSlots(count: number): string {
  const n = Math.max(0, Math.min(3, Math.floor(count || 0)));
  return SLOT_GLYPH[n];
}

export function countSlotsFromStr(slotsStr: string): number {
  if (!slotsStr) return 0;
  let count = 0;
  for (let i = 0; i < slotsStr.length; i++) {
    const ch = slotsStr[i];
    if (ch === '◯' || ch === 'O' || ch === 'o') count++;
  }
  return Math.min(3, count);
}

export function parseMaxDef(defStr: string): number {
  if (!defStr) return 0;
  const nums = defStr.match(/\d+/g);
  if (!nums || !nums.length) return 0;
  return parseInt(nums[nums.length - 1], 10) || 0;
}

export function parseResTuple(resStr: string): [number, number, number, number, number] {
  if (!resStr) return [0, 0, 0, 0, 0];
  const parts = resStr.split('/').map((s) => parseInt(s.trim(), 10) || 0);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0, parts[3] || 0, parts[4] || 0];
}

export interface ParsedSkillEntry {
  name: string;
  value: number | null;
  raw: string;
}

/**
 * Parses MHGU skill strings in BOTH real database formats:
 * - Space-separated: "Secret Arts: +10 Talisman Boost: +8 Fire Res: -2"
 * - Comma-separated: "Expert:+15 (Critical Eye +2), Tenderizer:+4"
 * - Special flag: "Torso Up: -"
 */
export function parseSkillEntries(str: string): ParsedSkillEntry[] {
  if (!str) return [];
  // Remove parenthetical active-skill notes like "(Critical Eye +2)"
  const clean = str.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/,/g, ' ').trim();
  if (!clean) return [];

  const entries: ParsedSkillEntry[] = [];
  const re = /([A-Za-z0-9][A-Za-z0-9'\-\+\s\/]*?)\s*[:：]\s*([+-]?\d+|—|-)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean)) !== null) {
    const name = m[1].trim();
    const valStr = m[2].trim();
    if (!name) continue;
    if (valStr === '-' || valStr === '—') {
      entries.push({ name, value: null, raw: `${name}: -` });
    } else {
      const val = parseInt(valStr, 10);
      if (!Number.isNaN(val)) {
        entries.push({
          name,
          value: val,
          raw: `${name}: ${val > 0 ? `+${val}` : val}`,
        });
      }
    }
  }
  return entries;
}

export function parseSkillString(str: string): Record<string, number> {
  const out: Record<string, number> = {};
  const entries = parseSkillEntries(str);
  for (const e of entries) {
    if (e.value !== null) {
      out[e.name] = (out[e.name] || 0) + e.value;
    }
  }
  return out;
}

export function parseMatLine(line: unknown): { name: string; qty: number; key: boolean } {
  if (typeof line !== 'string') {
    if (line && typeof line === 'object') {
      const obj = line as Record<string, unknown>;
      const rawName = String(obj.name ?? obj.n ?? '').trim();
      const rawQty = Number(obj.qty ?? obj.q ?? 1) || 1;
      return { name: rawName, qty: rawQty, key: false };
    }
    return { name: '', qty: 0, key: false };
  }
  const isKey = /^\[Key\]\s*/i.test(line);
  const clean = line.replace(/^\[Key\]\s*/i, '').trim();
  const m = clean.match(/^(.+?)\s+x(\d+)(?:\s*\(.*\))?$/i);
  if (m) {
    return { name: m[1].trim(), qty: parseInt(m[2], 10) || 1, key: isKey };
  }
  const bare = clean.replace(/\s*\(.*\)$/, '').trim();
  return { name: bare, qty: 1, key: isKey };
}

export function parseRarityNum(rareStr: string): number {
  const m = (rareStr || '').match(/(\d+)/);
  if (m) return parseInt(m[1], 10);
  if (/X/i.test(rareStr)) return 11;
  return 0;
}

export function buildArmorPiece(set: ArmorSetTuple, partIdx: number): EquippedArmorPiece | null {
  const piece = set[12]?.[partIdx];
  if (!piece) return null;
  return {
    setId: set[0],
    setName: set[1],
    rareLabel: set[3],
    clsCode: set[4],
    part: piece[0],
    name: piece[1],
    defMax: parseMaxDef(piece[2]),
    defRange: piece[2],
    res: piece[3],
    sl: countSlotsFromStr(piece[4]),
    skillsStr: piece[5],
    mats: piece[7] || [],
  };
}

export interface ComputedSkillRow {
  tree: string;
  rawPts: number;
  pts: number;
  active: SkillLevelTuple | null;
  nextPositive: SkillLevelTuple | null;
  isNegative: boolean;
}

export interface BuildComputation {
  totalDef: number;
  totalRes: [number, number, number, number, number];
  totalSlots: number;
  usedSlots: number;
  freeSlots: number;
  slotUsedByPart: Record<BuildSlotKey, number>;
  slotCapByPart: Record<BuildSlotKey, number>;
  torsoUpCount: number;
  hasSecretArts: boolean;
  hasTalismanUp: boolean;
  rawAttack: number;
  affinity: number;
  effectiveAffinity: number;
  sharpnessName: string;
  sharpnessMult: number;
  efr: number;
  skillRows: ComputedSkillRow[];
  activeSkills: ComputedSkillRow[];
  decoMats: string[];
}

export function resolveSkillLevel(
  tree: string,
  pts: number,
  skillMap: Map<string, SkillRecord>,
): { active: SkillLevelTuple | null; nextPositive: SkillLevelTuple | null } {
  const rec = skillMap.get(tree);
  if (!rec) return { active: null, nextPositive: null };
  const sorted = [...rec.l].sort((a, b) => a[0] - b[0]);
  let active: SkillLevelTuple | null = null;
  let nextPositive: SkillLevelTuple | null = null;

  if (pts >= 10) {
    for (const lv of sorted) {
      if (lv[0] > 0 && pts >= lv[0]) active = lv;
    }
    for (const lv of sorted) {
      if (lv[0] > pts) {
        nextPositive = lv;
        break;
      }
    }
  } else if (pts <= -10) {
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (sorted[i][0] < 0 && pts <= sorted[i][0]) active = sorted[i];
    }
    for (const lv of sorted) {
      if (lv[0] > 0) {
        nextPositive = lv;
        break;
      }
    }
  } else {
    for (const lv of sorted) {
      if (lv[0] > 0) {
        nextPositive = lv;
        break;
      }
    }
  }
  return { active, nextPositive };
}

export function computeBuild(
  build: BuildState,
  skillMap: Map<string, SkillRecord>,
  decoMap: Map<string, DecoTuple>,
): BuildComputation {
  const slotCapByPart: Record<BuildSlotKey, number> = {
    weapon: build.weapon?.sl || 0,
    Head: build.pieces.Head?.sl || 0,
    Chest: build.pieces.Chest?.sl || 0,
    Arms: build.pieces.Arms?.sl || 0,
    Waist: build.pieces.Waist?.sl || 0,
    Legs: build.pieces.Legs?.sl || 0,
    charm: build.charm.sl || 0,
  };

  const slotUsedByPart: Record<BuildSlotKey, number> = {
    weapon: 0,
    Head: 0,
    Chest: 0,
    Arms: 0,
    Waist: 0,
    Legs: 0,
    charm: 0,
  };

  const decoPtsByPart: Record<BuildSlotKey, Record<string, number>> = {
    weapon: {},
    Head: {},
    Chest: {},
    Arms: {},
    Waist: {},
    Legs: {},
    charm: {},
  };

  const decoMats: string[] = [];

  (Object.keys(slotCapByPart) as BuildSlotKey[]).forEach((slotKey) => {
    const ids = build.decos[slotKey] || [];
    for (const decoId of ids) {
      const d = decoMap.get(decoId);
      if (!d) continue;
      slotUsedByPart[slotKey] += d[2];
      if (d[3] && d[4]) decoPtsByPart[slotKey][d[3]] = (decoPtsByPart[slotKey][d[3]] || 0) + d[4];
      if (d[5] && d[6]) decoPtsByPart[slotKey][d[5]] = (decoPtsByPart[slotKey][d[5]] || 0) + d[6];
      const rec = d[7]?.[0]?.[1];
      if (rec) {
        for (const [mName, qty] of rec) decoMats.push(`${mName} x${qty}`);
      }
    }
  });

  // Base skills per armor part (including Torso Up detection)
  let torsoUpCount = 0;
  const partTotals: Record<ArmorPart, Record<string, number>> = {
    Head: {},
    Chest: {},
    Arms: {},
    Waist: {},
    Legs: {},
  };

  let totalDef = build.weapon?.def || 0;
  const totalRes: [number, number, number, number, number] = [0, 0, 0, 0, 0];

  for (const part of ARMOR_PARTS) {
    const p = build.pieces[part];
    if (!p) continue;
    totalDef += p.defMax;
    const r = parseResTuple(p.res);
    for (let i = 0; i < 5; i++) totalRes[i] += r[i];
    if (/Torso\s*Up/i.test(p.skillsStr)) {
      torsoUpCount++;
    } else {
      const parsed = parseSkillString(p.skillsStr);
      for (const [k, v] of Object.entries(parsed)) {
        partTotals[part][k] = (partTotals[part][k] || 0) + v;
      }
    }
    for (const [k, v] of Object.entries(decoPtsByPart[part])) {
      partTotals[part][k] = (partTotals[part][k] || 0) + v;
    }
  }

  // First pass to check Secret Arts & Talisman Up (Neset)
  const rawPts: Record<string, number> = {};
  const addPts = (map: Record<string, number>, mult = 1) => {
    for (const [k, v] of Object.entries(map)) {
      rawPts[k] = (rawPts[k] || 0) + v * mult;
    }
  };

  for (const part of ARMOR_PARTS) {
    if (part === 'Chest') {
      addPts(partTotals.Chest, 1 + torsoUpCount);
    } else {
      addPts(partTotals[part], 1);
    }
  }
  addPts(decoPtsByPart.weapon, 1);

  const charmPts: Record<string, number> = {};
  if (build.charm.s1 && build.charm.v1) charmPts[build.charm.s1] = (charmPts[build.charm.s1] || 0) + build.charm.v1;
  if (build.charm.s2 && build.charm.v2) charmPts[build.charm.s2] = (charmPts[build.charm.s2] || 0) + build.charm.v2;
  addPts(decoPtsByPart.charm, 1);

  const hasSecretArts = (rawPts['Skill +2'] || 0) >= 10 || (rawPts['Secret Arts'] || 0) >= 10;

  // In MHGU, Secret Arts (+10) grants +2 to every OTHER skill — including Talisman Boost!
  // So Neset's native Secret Arts +10 + Talisman Boost +8 becomes Talisman Boost +10 (Talisman Up).
  const effTalismanBoost =
    (rawPts['Talisman Boost'] || 0) + (hasSecretArts && (rawPts['Talisman Boost'] || 0) !== 0 ? 2 : 0);
  const effTalismanUp =
    (rawPts['Talisman Up'] || 0) + (hasSecretArts && (rawPts['Talisman Up'] || 0) !== 0 ? 2 : 0);
  const hasTalismanUp = effTalismanBoost >= 10 || effTalismanUp >= 10;

  // Add charm skills (doubled by Talisman Up, decorations in charm also double in MHGU Neset)
  const charmMult = hasTalismanUp ? 2 : 1;
  addPts(charmPts, charmMult);
  if (hasTalismanUp) addPts(decoPtsByPart.charm, 1);

  // Build final skill rows (Secret Arts gives +2 to every non-zero skill except Secret Arts / Skill +2 itself)
  const skillRows: ComputedSkillRow[] = Object.keys(rawPts)
    .filter((tree) => rawPts[tree] !== 0)
    .map((tree) => {
      const base = rawPts[tree];
      const bonus = hasSecretArts && tree !== 'Skill +2' && tree !== 'Secret Arts' ? 2 : 0;
      const pts = base + bonus;
      const { active, nextPositive } = resolveSkillLevel(tree, pts, skillMap);
      return {
        tree,
        rawPts: base,
        pts,
        active,
        nextPositive,
        isNegative: pts <= -10,
      };
    })
    .sort((a, b) => {
      const aAct = a.active ? (a.active[0] > 0 ? 2 : 1) : 0;
      const bAct = b.active ? (b.active[0] > 0 ? 2 : 1) : 0;
      if (aAct !== bAct) return bAct - aAct;
      if (b.pts !== a.pts) return b.pts - a.pts;
      return a.tree.localeCompare(b.tree);
    });

  const activeSkills = skillRows.filter((r) => r.active !== null);

  // Effective Raw Calculation
  let rawAttack = build.weapon?.raw || 0;
  let affinity = build.weapon?.aff || 0;
  let critMult = 1.25;

  for (const r of activeSkills) {
    const nm = r.active?.[1] || '';
    if (nm === 'Attack Up (S)') rawAttack += 10;
    else if (nm === 'Attack Up (M)') rawAttack += 15;
    else if (nm === 'Attack Up (L)') rawAttack += 20;
    else if (nm === 'Critical Eye +1') affinity += 10;
    else if (nm === 'Critical Eye +2') affinity += 20;
    else if (nm === 'Critical Eye +3') affinity += 30;
    else if (nm === 'Weakness Exploit') affinity += 50;
    else if (nm === 'Critical Boost') critMult = 1.4;
    else if (nm === 'Defense Up (S)') totalDef += 15;
    else if (nm === 'Defense Up (M)') totalDef += 25;
    else if (nm === 'Defense Up (L)') totalDef += 35;
  }

  let sharpnessName = 'None';
  let sharpnessMult = 1;
  if (build.weapon) {
    const shIdx = build.sharpnessPlus;
    if (build.weapon.sh && build.weapon.sh[shIdx]) {
      const bar = build.weapon.sh[shIdx];
      let highest = 0;
      for (let i = 6; i >= 0; i--) {
        if (bar[i] > 0) {
          highest = i;
          break;
        }
      }
      sharpnessName = SHARPNESS_NAMES[highest];
      sharpnessMult = SHARPNESS_MULT[sharpnessName] || 1;
    } else if (build.weapon.sb) {
      sharpnessName = shIdx === 2 && build.weapon.sp2 ? build.weapon.sp2 : build.weapon.sb;
      sharpnessMult = SHARPNESS_MULT[sharpnessName] || 1;
    }
  }

  const effectiveAffinity = Math.max(-100, Math.min(100, affinity));
  const critFactor =
    effectiveAffinity >= 0
      ? 1 + (effectiveAffinity / 100) * (critMult - 1)
      : 1 + (effectiveAffinity / 100) * 0.25;

  const efr = Math.round(rawAttack * sharpnessMult * critFactor);

  const totalSlots = (Object.values(slotCapByPart) as number[]).reduce((a, b) => a + b, 0);
  const usedSlots = (Object.values(slotUsedByPart) as number[]).reduce((a, b) => a + b, 0);

  return {
    totalDef,
    totalRes,
    totalSlots,
    usedSlots,
    freeSlots: Math.max(0, totalSlots - usedSlots),
    slotUsedByPart,
    slotCapByPart,
    torsoUpCount,
    hasSecretArts,
    hasTalismanUp,
    rawAttack,
    affinity,
    effectiveAffinity,
    sharpnessName,
    sharpnessMult,
    efr,
    skillRows,
    activeSkills,
    decoMats,
  };
}

export function createEmptyBuild(cls: 'B' | 'G' = 'B'): BuildState {
  return {
    id: `bld-${Date.now()}`,
    title: 'Active Build',
    cls,
    weapon: null,
    pieces: {},
    charm: { name: 'Charm', s1: '', v1: 0, s2: '', v2: 0, sl: 0 },
    decos: {
      weapon: [],
      Head: [],
      Chest: [],
      Arms: [],
      Waist: [],
      Legs: [],
      charm: [],
    },
    sharpnessPlus: 0,
  };
}

export function computeWeaponEfr(raw: number, aff: number, sharpnessLabel?: string): number {
  const mult = sharpnessLabel ? SHARPNESS_MULT[sharpnessLabel] || 1 : 1;
  const clamped = Math.max(-100, Math.min(100, aff || 0));
  const crit = 1 + (clamped / 100) * 0.25;
  return Math.round((raw || 0) * mult * crit);
}

export function aggregateWishlistMats(items: { mats: string[] }[]): Array<{ name: string; qty: number }> {
  const map = new Map<string, number>();
  if (!Array.isArray(items)) return [];
  for (const item of items) {
    if (!item || !Array.isArray(item.mats)) continue;
    for (const line of item.mats) {
      const parsed = parseMatLine(line);
      if (!parsed.name || parsed.qty <= 0) continue;
      map.set(parsed.name, (map.get(parsed.name) || 0) + parsed.qty);
    }
  }
  return Array.from(map.entries())
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
}

export const ELEMENT_LABEL: Record<string, string> = {
  Fire: 'Fire',
  Water: 'Water',
  Thunder: 'Thunder',
  Ice: 'Ice',
  Dragon: 'Dragon',
  Poison: 'Poison',
  Paralysis: 'Paralysis',
  Sleep: 'Sleep',
  Blast: 'Blast',
};
