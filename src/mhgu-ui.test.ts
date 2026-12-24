import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import {
  aggregateWishlistMats,
  computeBuild,
  computeWeaponEfr,
  createEmptyBuild,
  parseSkillString,
} from './lib/mhguMath.ts';
import type { DecoTuple, SkillRecord } from './types/mhgu.ts';

const EXPECTED_DBS = [
  'armor',
  'bow',
  'cb',
  'db',
  'decos',
  'gl',
  'gs',
  'guides',
  'ham',
  'hbg',
  'hh',
  'ig',
  'items',
  'lan',
  'lbg',
  'ls',
  'mon',
  'sa',
  'skills',
  'sns',
];

test('All 20 compressed MHGU databases exist and decompress cleanly', () => {
  for (const key of EXPECTED_DBS) {
    const fp = path.join('public', 'data', `${key}.gz.bin`);
    assert.ok(fs.existsSync(fp), `Missing database file: ${fp}`);
    const raw = fs.readFileSync(fp);
    const json = JSON.parse(zlib.gunzipSync(raw).toString('utf8'));
    if (Array.isArray(json)) {
      assert.ok(json.length > 0, `Empty array DB: ${key}`);
    } else {
      assert.ok(json && typeof json === 'object', `Invalid object DB: ${key}`);
    }
  }
});

test('Entry HTML mounts Vite React app and keeps retro-gray pre-paint theme init', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /id="root"/);
  assert.match(html, /src="\/src\/main\.tsx"/);
  assert.match(html, /data-theme="station"/);
  assert.match(html, /IBM\+Plex\+Sans/);
  assert.match(html, /IBM\+Plex\+Mono/);
  assert.match(html, /mhgu_guild_theme/);
});

test('Service worker caches v14 shell and compressed data files', () => {
  const sw = fs.readFileSync(path.join('public', 'sw.js'), 'utf8');
  assert.match(sw, /mhgu-desk-v14\.\d+/);
  assert.match(sw, /\/data\//);
});

test('Skill string parser & EFR calculation match MHGU rules', () => {
  const parsed = parseSkillString('Expert:+15 (Critical Eye +2), Tenderizer:+4, Defense:-2');
  assert.equal(parsed.Expert, 15);
  assert.equal(parsed.Tenderizer, 4);
  assert.equal(parsed.Defense, -2);

  assert.equal(computeWeaponEfr(300, 0, 'White'), 396);
  assert.equal(computeWeaponEfr(300, 40, 'White'), Math.round(300 * 1.32 * 1.1));
});

test('Build simulator accurately applies Torso Up, Neset Secret Arts (+2), and Talisman Up', () => {
  const skills: SkillRecord[] = [
    { n: 'Tenderizer', u: 't', c: 'off', l: [[10, 'Weakness Exploit', '']] },
    { n: 'Expert', u: 'e', c: 'off', l: [[10, 'Critical Eye +1', ''], [15, 'Critical Eye +2', '']] },
    { n: 'Skill +2', u: 's', c: 'spc', l: [[10, 'Secret Arts', '']] },
    { n: 'Talisman Boost', u: 'tb', c: 'spc', l: [[10, 'Talisman Up', '']] },
  ];
  const skillMap = new Map(skills.map((s) => [s.n, s]));
  const decoMap = new Map<string, DecoTuple>([
    ['tend1', ['tend1', 'Tenderizer Jwl 1', 1, 'Tenderizer', 1, '', 0, []]],
  ]);

  const b = createEmptyBuild('B');
  b.weapon = {
    cls: 'gs',
    id: 'w1',
    lv: 1,
    name: 'Test Blade',
    raw: 300,
    aff: 0,
    def: 0,
    sl: 3,
    sb: 'White',
    mats: [],
  };
  b.pieces.Chest = {
    setId: 's1',
    setName: 'Test',
    rareLabel: 'Rare 10',
    clsCode: 'B',
    part: 'Chest',
    name: 'Test Mail',
    defMax: 120,
    defRange: '120',
    res: '0/0/0/0/0',
    sl: 1,
    skillsStr: 'Tenderizer:+4, Skill +2:+10, Talisman Boost:+10',
    mats: [],
  };
  b.pieces.Legs = {
    setId: 's2',
    setName: 'Torso Up',
    rareLabel: 'Rare 8',
    clsCode: 'B',
    part: 'Legs',
    name: 'Test Greaves',
    defMax: 100,
    defRange: '100',
    res: '0/0/0/0/0',
    sl: 0,
    skillsStr: 'Torso Up:+1',
    mats: [],
  };
  b.charm = { name: 'Charm', s1: 'Expert', v1: 6, s2: '', v2: 0, sl: 0 };

  const comp = computeBuild(b, skillMap, decoMap);
  const tend = comp.skillRows.find((r) => r.tree === 'Tenderizer');
  const exp = comp.skillRows.find((r) => r.tree === 'Expert');

  // Tenderizer: Chest 4 * (1 + 1 Torso Up) + 2 Secret Arts = 10 -> Weakness Exploit
  assert.equal(tend?.pts, 10);
  assert.equal(tend?.active?.[1], 'Weakness Exploit');
  // Expert: Charm 6 * 2 Talisman Up + 2 Secret Arts = 14 -> Critical Eye +1
  assert.equal(exp?.pts, 14);
  assert.equal(exp?.active?.[1], 'Critical Eye +1');
  assert.equal(comp.hasSecretArts, true);
  assert.equal(comp.hasTalismanUp, true);
});

test('Wishlist material aggregator sums duplicate materials cleanly', () => {
  const agg = aggregateWishlistMats([
    { mats: ['[Key] Rathalos Ruby x1', 'Iron Ore x4'] },
    { mats: ['Iron Ore x6', 'Rathalos Ruby x2'] },
  ]);
  assert.deepEqual(agg, [
    { name: 'Iron Ore', qty: 10 },
    { name: 'Rathalos Ruby', qty: 3 },
  ]);
});

test('Real armor DB: space-separated skills parse cleanly and full Neset activates both Secret Arts and Talisman Up', () => {
  const loadGz = (k: string) =>
    JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join('public', 'data', `${k}.gz.bin`))).toString('utf8'));
  const armor = loadGz('armor');
  const skills: SkillRecord[] = loadGz('skills');
  const decos: DecoTuple[] = loadGz('decos');
  const skillMap = new Map(skills.map((s) => [s.n, s]));
  const decoMap = new Map(decos.map((d) => [d[0], d]));

  const multi = parseSkillString('Defense: +2 Honey: +2 Attack: -2');
  assert.deepEqual(multi, { Defense: 2, Honey: 2, Attack: -2 });

  const neset = armor.find((a: unknown[]) => a[1] === 'Neset' && a[4] === 'B');
  assert.ok(neset, 'Neset Blademaster set missing');

  const b = createEmptyBuild('B');
  neset[12].forEach((p: [string, string, string, string, string, string, number, string[]]) => {
    const part = p[0] as 'Head' | 'Chest' | 'Arms' | 'Waist' | 'Legs';
    b.pieces[part] = {
      setId: neset[0],
      setName: neset[1],
      rareLabel: neset[3],
      clsCode: neset[4],
      part,
      name: p[1],
      defMax: 172,
      defRange: p[2],
      res: p[3],
      sl: (p[4].match(/◯/g) || []).length,
      skillsStr: p[5],
      mats: p[7],
    };
  });
  b.charm = { name: 'Charm', s1: 'Tenderizer', v1: 5, s2: '', v2: 0, sl: 0 };

  const comp = computeBuild(b, skillMap, decoMap);
  assert.equal(comp.hasSecretArts, true, 'Neset should activate Secret Arts');
  assert.equal(comp.hasTalismanUp, true, 'Neset Secret Arts (+2) must boost Talisman Boost 8 -> 10');
  const tend = comp.skillRows.find((r) => r.tree === 'Tenderizer');
  assert.equal(tend?.pts, 12, 'Tenderizer 5 * 2 (Talisman Up) + 2 (Secret Arts) = 12');
});

test('Real weapon DB: GS tree parent references match baseKey when unwrapped from object', () => {
  const gs = JSON.parse(
    zlib.gunzipSync(fs.readFileSync(path.join('public', 'data', 'gs.gz.bin'))).toString('utf8'),
  );
  const byKey = new Set(gs.map((w: { baseKey: string }) => w.baseKey));
  let broken = 0;
  for (const w of gs) {
    if (!w.parent) continue;
    const pk = typeof w.parent === 'string' ? w.parent : w.parent.parent;
    if (!byKey.has(pk)) broken++;
  }
  assert.equal(broken, 0, `Found ${broken} broken GS parent links`);
});
