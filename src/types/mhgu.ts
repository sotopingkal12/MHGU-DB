export type ThemeId = 'station' | 'ibm' | 'crt';
export type LangId = 'id' | 'en';
export type ViewId = 'hub' | 'weapons' | 'armor' | 'monsters' | 'build' | 'info' | 'pin';
export type InfoTabId = 'items' | 'skills' | 'decos' | 'guides';
export type HunterClass = 'B' | 'G';

export type WeaponClassKey =
  | 'gs'
  | 'ls'
  | 'sns'
  | 'db'
  | 'ham'
  | 'hh'
  | 'lan'
  | 'gl'
  | 'sa'
  | 'cb'
  | 'ig'
  | 'lbg'
  | 'hbg'
  | 'bow';

export type ArmorPart = 'Head' | 'Chest' | 'Arms' | 'Waist' | 'Legs';
export type BuildSlotKey = 'weapon' | ArmorPart | 'charm';

export interface WeaponForgeInfo {
  z: number;
  c?: string[];
  u?: string[];
  s?: string[];
}

export interface WeaponBranch {
  to: string;
  fromLv: number;
}

export type SharpnessTuple = [number, number, number, number, number, number, number];
export type SharpnessSet = [SharpnessTuple, SharpnessTuple, SharpnessTuple];

export interface WeaponLevel {
  lv: number;
  name: string;
  raw: number;
  aff: number;
  def: number;
  sl: number;
  el?: string;
  ev?: number;
  sh?: SharpnessSet;
  sb?: string;
  sp2?: string;
  fg?: WeaponForgeInfo;
  nt?: string;
  shl?: string;
  ph?: string;
  rl?: string;
  rc?: string;
  dv?: string;
  am?: Array<number | number[]>;
  sg?: string[];
  rf?: string[];
  in?: string[];
  arc?: string;
  ch?: Array<[string, number, number]>;
  ct?: string[];
}

export interface WeaponRecord {
  id: string;
  num: number;
  tree: string;
  baseKey: string;
  evo: string;
  rare: string;
  dev: string;
  mon: string;
  minRaw: number;
  maxRaw: number;
  rawRange: string;
  el?: string;
  ev?: number;
  affinity: number;
  defense: number;
  slots: string;
  slotCount: number;
  sb?: string;
  sp2?: string;
  notes?: string;
  shelling?: string;
  phial?: string;
  mats: string;
  src: string;
  parent: string | { parent: string; fromLv: number } | null;
  branches: WeaponBranch[];
  levels: WeaponLevel[];
}

export type HornSong = [seq: string, name: string, effect: string];
export interface HornDatabase {
  weapons: WeaponRecord[];
  songs: Record<string, HornSong[]>;
}

export interface KinsectRecord {
  name: string;
  type: string;
  power: number;
  weight: number;
  speed: number;
  skills: string[];
  extract_buffs: string[];
}

export interface InsectGlaiveDatabase {
  weapons: WeaponRecord[];
  kinsects: KinsectRecord[];
}

export type ArmorPieceTuple = [
  part: ArmorPart,
  name: string,
  def: string,
  res: string,
  slotsStr: string,
  skillsStr: string,
  price: number,
  forgeMats: string[],
  scrap: string[],
  upgrades: Array<string[] | string>,
];

export type ArmorSetTuple = [
  id: string,
  name: string,
  rareNum: number,
  rareLabel: string,
  clsCode: 'B' | 'G' | 'X',
  kind: string,
  gender: string,
  defRange: string,
  resSlash: string,
  slots: number,
  skillsStr: string,
  url: string,
  pieces: ArmorPieceTuple[],
];

export type ItemMonsterDrop = [rank: string, monster: string, method: string, qty: number, pct: number];
export type ItemQuestReward = [quest: string, slot: string, qty: number, pct: number];
export type ItemMapGather = [rank: string, map: string, area: string, node: string | null, rng: string | null, qty: number, pct: number];
export type ItemMeownster = [rank: string, region: string, slot: string, state: string, qty: number, pct: number];
export type ItemHfh = [rank: string, area: string, grade: string, qty: number, pct: number];

export type ItemTuple = [
  hex: string,
  name: string,
  carry: number,
  sell: number,
  maxPct: number,
  monsterDrops: ItemMonsterDrop[],
  questRewards: ItemQuestReward[],
  mapGather: ItemMapGather[],
  meownster: ItemMeownster[],
  hfh: ItemHfh[],
];

export type MonsterHitzoneRow = [
  part: string,
  slash: number,
  impact: number,
  shot: number,
  fire: number,
  water: number,
  thunder: number,
  ice: number,
  dragon: number,
  dizzy: number,
  exhaust: number,
];

export interface MonsterHitzoneState {
  s: string;
  p: MonsterHitzoneRow[];
}

export type MonsterBreakPart = [part: string, stagger: number | null, breakHp: number | null, extract: string];
export type MonsterAbnormalRow = [status: string, initial: number, increase: number, max: number, damage: number, time: string, reduction: string];
export type MonsterHabitatArea = [area: string, normal: string, angry: string, fatigue: string];
export type MonsterHabitat = [map: string, areas: MonsterHabitatArea[]];

export interface MonsterRecord {
  id: string;
  name: string;
  lg: 0 | 1;
  url: string;
  cr: [number, number, number, number] | null;
  hd: MonsterHitzoneState[];
  bp: MonsterBreakPart[];
  ab: MonsterAbnormalRow[];
  hb: MonsterHabitat[];
}

export type SkillLevelTuple = [pts: number, name: string, desc: string];
export interface SkillRecord {
  n: string;
  u: string;
  c: string;
  l: SkillLevelTuple[];
}

export type DecoRecipeMat = [name: string, qty: number];
export type DecoRecipe = [label: string, mats: DecoRecipeMat[]];
export type DecoTuple = [
  id: string,
  name: string,
  slots: number,
  skill1: string,
  val1: number,
  skill2: string,
  val2: number,
  recipes: DecoRecipe[],
];

export interface GuideLesson {
  id: string;
  code: string;
  title: string;
  summary: string;
  concept: string;
  points: string[];
  case?: string;
  sources?: string[];
}

export interface GuideChapter {
  id: string;
  code: string;
  title: string;
  summary?: string;
  lessons: GuideLesson[];
}

export interface GuideExamItem {
  id: string;
  lessonId: string;
  q: string;
  opts: string[];
  ans: number;
  exp: string;
}

export interface GuidesDatabase {
  version: number;
  chapters: GuideChapter[];
  exam: GuideExamItem[];
}

export interface WeaponMeta {
  key: WeaponClassKey;
  short: string;
  nameEn: string;
  nameId: string;
  cls: HunterClass;
  hasSharpness: boolean;
}

export interface EquippedWeapon {
  cls: WeaponClassKey;
  id: string;
  lv: number;
  name: string;
  raw: number;
  aff: number;
  def: number;
  sl: number;
  el?: string;
  ev?: number;
  sb?: string;
  sp2?: string;
  sh?: SharpnessSet;
  mats: string[];
}

export interface EquippedArmorPiece {
  setId: string;
  setName: string;
  rareLabel: string;
  clsCode: 'B' | 'G' | 'X';
  part: ArmorPart;
  name: string;
  defMax: number;
  defRange: string;
  res: string;
  sl: number;
  skillsStr: string;
  mats: string[];
}

export interface CharmConfig {
  name: string;
  s1: string;
  v1: number;
  s2: string;
  v2: number;
  sl: number;
}

export interface BuildState {
  id: string;
  title: string;
  cls: HunterClass;
  weapon: EquippedWeapon | null;
  pieces: Partial<Record<ArmorPart, EquippedArmorPiece | null>>;
  charm: CharmConfig;
  decos: Record<BuildSlotKey, string[]>;
  sharpnessPlus: 0 | 1 | 2;
}

export interface WishlistItem {
  uid: string;
  type: 'weapon' | 'armor' | 'deco' | 'item';
  title: string;
  sub: string;
  mats: string[];
  meta?: {
    cls?: WeaponClassKey;
    id?: string;
    lv?: number;
  };
}

export type InspectorTarget =
  | { kind: 'material'; name: string }
  | { kind: 'skill'; name: string }
  | { kind: 'weapon'; cls: WeaponClassKey; id: string; lv?: number }
  | { kind: 'armor'; id: string; part?: ArmorPart }
  | { kind: 'monster'; id: string }
  | { kind: 'deco'; id: string }
  | null;

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'info' | 'accent' | 'ok';
}

export interface CompareWeaponEntry {
  cls: WeaponClassKey;
  id: string;
  lv: number;
}
