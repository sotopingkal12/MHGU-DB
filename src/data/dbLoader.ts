import type {
  ArmorSetTuple,
  DecoTuple,
  GuidesDatabase,
  HornDatabase,
  HornSong,
  InsectGlaiveDatabase,
  ItemTuple,
  KinsectRecord,
  MonsterRecord,
  SkillRecord,
  WeaponClassKey,
  WeaponMeta,
  WeaponRecord,
} from '../types/mhgu';

export const WEAPON_REGISTRY: WeaponMeta[] = [
  { key: 'gs', short: 'GS', nameEn: 'Great Sword', nameId: 'Great Sword', cls: 'B', hasSharpness: true },
  { key: 'ls', short: 'LS', nameEn: 'Long Sword', nameId: 'Long Sword', cls: 'B', hasSharpness: true },
  { key: 'sns', short: 'SnS', nameEn: 'Sword & Shield', nameId: 'Sword & Shield', cls: 'B', hasSharpness: true },
  { key: 'db', short: 'DB', nameEn: 'Dual Blades', nameId: 'Dual Blades', cls: 'B', hasSharpness: true },
  { key: 'ham', short: 'HAM', nameEn: 'Hammer', nameId: 'Hammer', cls: 'B', hasSharpness: true },
  { key: 'hh', short: 'HH', nameEn: 'Hunting Horn', nameId: 'Hunting Horn', cls: 'B', hasSharpness: true },
  { key: 'lan', short: 'LAN', nameEn: 'Lance', nameId: 'Lance', cls: 'B', hasSharpness: true },
  { key: 'gl', short: 'GL', nameEn: 'Gunlance', nameId: 'Gunlance', cls: 'B', hasSharpness: true },
  { key: 'sa', short: 'SA', nameEn: 'Switch Axe', nameId: 'Switch Axe', cls: 'B', hasSharpness: true },
  { key: 'cb', short: 'CB', nameEn: 'Charge Blade', nameId: 'Charge Blade', cls: 'B', hasSharpness: true },
  { key: 'ig', short: 'IG', nameEn: 'Insect Glaive', nameId: 'Insect Glaive', cls: 'B', hasSharpness: true },
  { key: 'lbg', short: 'LBG', nameEn: 'Light Bowgun', nameId: 'Light Bowgun', cls: 'G', hasSharpness: false },
  { key: 'hbg', short: 'HBG', nameEn: 'Heavy Bowgun', nameId: 'Heavy Bowgun', cls: 'G', hasSharpness: false },
  { key: 'bow', short: 'BOW', nameEn: 'Bow', nameId: 'Bow', cls: 'G', hasSharpness: false },
];

export const WEAPON_META_MAP: Record<WeaponClassKey, WeaponMeta> = WEAPON_REGISTRY.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<WeaponClassKey, WeaponMeta>,
);

const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

async function loadCompressedJson<T>(key: string): Promise<T> {
  if (cache.has(key)) {
    return cache.get(key) as T;
  }
  const existing = inflight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const task = (async () => {
    const res = await fetch(`./data/${key}.gz.bin`);
    if (!res.ok) {
      throw new Error(`Failed to load database "${key}" (${res.status})`);
    }
    const stream = res.body;
    if (stream && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('gzip');
      const data = (await new Response(stream.pipeThrough(ds)).json()) as T;
      cache.set(key, data);
      return data;
    }
    const fallback = (await res.json()) as T;
    cache.set(key, fallback);
    return fallback;
  })();

  inflight.set(key, task);
  try {
    return await task;
  } finally {
    inflight.delete(key);
  }
}

export interface LoadedWeaponBundle {
  weapons: WeaponRecord[];
  songs?: Record<string, HornSong[]>;
  kinsects?: KinsectRecord[];
}

export function isDbLoaded(key: string): boolean {
  return cache.has(key);
}

export function loadArmor(): Promise<ArmorSetTuple[]> {
  return loadCompressedJson<ArmorSetTuple[]>('armor');
}

export function loadItems(): Promise<ItemTuple[]> {
  return loadCompressedJson<ItemTuple[]>('items');
}

export function loadMonsters(): Promise<MonsterRecord[]> {
  return loadCompressedJson<MonsterRecord[]>('mon');
}

export function loadSkills(): Promise<SkillRecord[]> {
  return loadCompressedJson<SkillRecord[]>('skills');
}

export function loadDecos(): Promise<DecoTuple[]> {
  return loadCompressedJson<DecoTuple[]>('decos');
}

export function loadGuides(): Promise<GuidesDatabase> {
  return loadCompressedJson<GuidesDatabase>('guides');
}

export async function loadWeaponClass(cls: WeaponClassKey): Promise<LoadedWeaponBundle> {
  if (cls === 'hh') {
    const raw = await loadCompressedJson<HornDatabase>('hh');
    return { weapons: raw.weapons, songs: raw.songs };
  }
  if (cls === 'ig') {
    const raw = await loadCompressedJson<InsectGlaiveDatabase>('ig');
    return { weapons: raw.weapons, kinsects: raw.kinsects };
  }
  const weapons = await loadCompressedJson<WeaponRecord[]>(cls);
  return { weapons };
}

export function getCachedDb<T>(key: string): T | null {
  return (cache.get(key) as T | undefined) ?? null;
}
