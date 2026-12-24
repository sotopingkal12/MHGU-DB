import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bookmark,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { loadArmor, loadDecos, loadSkills, loadWeaponClass, WEAPON_REGISTRY } from '../data/dbLoader';
import {
  ARMOR_PARTS,
  buildArmorPiece,
  computeBuild,
  createEmptyBuild,
  formatSlots,
} from '../lib/mhguMath';
import type {
  ArmorPart,
  ArmorSetTuple,
  BuildSlotKey,
  BuildState,
  DecoTuple,
  InspectorTarget,
  LangId,
  SkillRecord,
  WeaponClassKey,
  WishlistItem,
} from '../types/mhgu';
import { CentrifugeSlotGauge } from './CentrifugeVisuals';
import { ArmorPartIcon, SlotGlyph, WeaponIcon } from './Icons';

interface BuildSimulatorViewProps {
  build: BuildState;
  savedBuilds: BuildState[];
  lang: LangId;
  onUpdateBuild: (b: BuildState) => void;
  onSaveBuildToList: (b: BuildState) => void;
  onDeleteSavedBuild: (id: string) => void;
  onLoadSavedBuild: (b: BuildState) => void;
  onInspect: (t: InspectorTarget) => void;
  onPinMany: (items: WishlistItem[]) => void;
  onToast: (text: string) => void;
}

const SLOT_ORDER: BuildSlotKey[] = ['weapon', 'Head', 'Chest', 'Arms', 'Waist', 'Legs', 'charm'];

export const BuildSimulatorView: React.FC<BuildSimulatorViewProps> = ({
  build,
  savedBuilds,
  lang,
  onUpdateBuild,
  onSaveBuildToList,
  onDeleteSavedBuild,
  onLoadSavedBuild,
  onInspect,
  onPinMany,
  onToast,
}) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);

  const [armorDb, setArmorDb] = useState<ArmorSetTuple[]>([]);
  const [skillsDb, setSkillsDb] = useState<SkillRecord[]>([]);
  const [decosDb, setDecosDb] = useState<DecoTuple[]>([]);

  const [pickerMode, setPickerMode] = useState<
    | { kind: 'armor'; part: ArmorPart }
    | { kind: 'weapon' }
    | { kind: 'deco'; slot: BuildSlotKey }
    | { kind: 'finder' }
    | null
  >(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerWepCls, setPickerWepCls] = useState<WeaponClassKey>(build.cls === 'G' ? 'hbg' : 'gs');
  const [pickerWepList, setPickerWepList] = useState<
    Array<{ id: string; name: string; raw: number; aff: number; def: number; sl: number; lv: number; sb?: string; sp2?: string; el?: string; ev?: number; sh?: BuildState['weapon'] extends infer W ? W extends { sh?: infer S } ? S : never : never; mats: string[] }>
  >([]);
  const [finderSkill, setFinderSkill] = useState('Weakness Exploit');

  useEffect(() => {
    Promise.all([
      loadArmor().then(setArmorDb),
      loadSkills().then(setSkillsDb),
      loadDecos().then(setDecosDb),
    ]);
  }, []);

  useEffect(() => {
    if (pickerMode?.kind !== 'weapon') return;
    let alive = true;
    loadWeaponClass(pickerWepCls).then((bundle) => {
      if (!alive) return;
      const rows = bundle.weapons.map((w) => {
        const lv = w.levels[w.levels.length - 1];
        return {
          id: w.id,
          name: lv?.name || w.tree,
          raw: lv?.raw || w.maxRaw,
          aff: lv?.aff ?? w.affinity,
          def: lv?.def ?? w.defense,
          sl: lv?.sl ?? w.slotCount,
          lv: lv?.lv || w.levels.length,
          sb: lv?.sb || w.sb,
          sp2: lv?.sp2 || w.sp2,
          el: lv?.el || w.el,
          ev: lv?.ev ?? w.ev,
          sh: lv?.sh,
          mats: [...(lv?.fg?.c || []), ...(lv?.fg?.u || [])],
        };
      });
      setPickerWepList(rows);
    });
    return () => {
      alive = false;
    };
  }, [pickerMode, pickerWepCls]);

  const skillMap = useMemo(() => {
    const m = new Map<string, SkillRecord>();
    for (const s of skillsDb) m.set(s.n, s);
    return m;
  }, [skillsDb]);

  const decoMap = useMemo(() => {
    const m = new Map<string, DecoTuple>();
    for (const d of decosDb) m.set(d[0], d);
    return m;
  }, [decosDb]);

  const comp = useMemo(() => computeBuild(build, skillMap, decoMap), [build, skillMap, decoMap]);

  const skillNames = useMemo(() => skillsDb.map((s) => s.n).sort(), [skillsDb]);

  const applyPreset = (presetKey: 'buja' | 'silversol' | 'neset') => {
    if (!armorDb.length) return;
    const findSet = (needle: RegExp) =>
      armorDb.find((s) => needle.test(s[1]) && (s[4] === build.cls || s[4] === 'X') && s[12].length >= 5);
    let set: ArmorSetTuple | undefined;
    if (presetKey === 'buja') {
      const b = findSet(/Bulldrome/i);
      const j = findSet(/Jaggi/i);
      if (b && j) {
        const pieces: BuildState['pieces'] = {
          Head: buildArmorPiece(b, 0),
          Chest: buildArmorPiece(j, 1),
          Arms: buildArmorPiece(b, 2),
          Waist: buildArmorPiece(j, 3),
          Legs: buildArmorPiece(b, 4),
        };
        onUpdateBuild({ ...build, title: 'BuJaBuJaBu', pieces });
        onToast(L('Preset BuJaBuJaBu dimuat', 'Loaded BuJaBuJaBu preset'));
        return;
      }
    } else if (presetKey === 'silversol') {
      set = findSet(/Silver Sol.*Z/i) || findSet(/Silver Sol/i);
    } else {
      set = findSet(/Neset/i);
    }
    if (set) {
      const pieces: BuildState['pieces'] = {};
      set[12].forEach((p, idx) => {
        pieces[p[0]] = buildArmorPiece(set!, idx);
      });
      onUpdateBuild({ ...build, title: set[1], pieces });
      onToast(`${L('Preset dimuat:', 'Loaded preset:')} ${set[1]}`);
    } else {
      onToast(L('Preset tidak ditemukan untuk kelas ini.', 'Preset not found for this class.'));
    }
  };

  const pinWholeBuild = () => {
    const list: WishlistItem[] = [];
    if (build.weapon) {
      list.push({
        uid: `wep-${build.weapon.cls}-${build.weapon.id}-${build.weapon.lv}`,
        type: 'weapon',
        title: build.weapon.name,
        sub: `${build.weapon.cls.toUpperCase()} LV ${build.weapon.lv}`,
        mats: build.weapon.mats,
      });
    }
    for (const part of ARMOR_PARTS) {
      const p = build.pieces[part];
      if (p) {
        list.push({
          uid: `arm-${p.setId}-${p.part}`,
          type: 'armor',
          title: p.name,
          sub: `${p.setName} · ${p.part}`,
          mats: p.mats,
        });
      }
    }
    if (comp.decoMats.length) {
      list.push({
        uid: `deco-pack-${Date.now()}`,
        type: 'deco',
        title: `${build.title} Jewels`,
        sub: `${comp.usedSlots} slots`,
        mats: comp.decoMats,
      });
    }
    if (!list.length) {
      onToast(L('Build masih kosong.', 'Build is empty.'));
      return;
    }
    onPinMany(list);
  };

  const addDeco = (slotKey: BuildSlotKey, deco: DecoTuple) => {
    const free = comp.slotCapByPart[slotKey] - comp.slotUsedByPart[slotKey];
    if (deco[2] > free) {
      onToast(L('Slot tidak cukup.', 'Not enough free slots.'));
      return;
    }
    onUpdateBuild({
      ...build,
      decos: {
        ...build.decos,
        [slotKey]: [...(build.decos[slotKey] || []), deco[0]],
      },
    });
  };

  const removeDecoAt = (slotKey: BuildSlotKey, idx: number) => {
    const next = [...(build.decos[slotKey] || [])];
    next.splice(idx, 1);
    onUpdateBuild({ ...build, decos: { ...build.decos, [slotKey]: next } });
  };

  const armorCandidates = useMemo(() => {
    if (pickerMode?.kind !== 'armor') return [];
    const q = pickerQuery.trim().toLowerCase();
    const out: Array<{ set: ArmorSetTuple; idx: number; name: string; skills: string; slots: number; def: string }> = [];
    for (const set of armorDb) {
      if (set[4] !== build.cls && set[4] !== 'X') continue;
      set[12].forEach((p, idx) => {
        if (p[0] !== pickerMode.part) return;
        if (q && !p[1].toLowerCase().includes(q) && !p[5].toLowerCase().includes(q) && !set[1].toLowerCase().includes(q)) return;
        out.push({
          set,
          idx,
          name: p[1],
          skills: p[5],
          slots: (p[4].match(/[◯Oo]/g) || []).length,
          def: p[2],
        });
      });
    }
    return out.slice(0, 70);
  }, [pickerMode, pickerQuery, armorDb, build.cls]);

  const decoCandidates = useMemo(() => {
    if (pickerMode?.kind !== 'deco') return [];
    const q = pickerQuery.trim().toLowerCase();
    const free = comp.slotCapByPart[pickerMode.slot] - comp.slotUsedByPart[pickerMode.slot];
    return decosDb.filter((d) => {
      if (d[2] > free) return false;
      if (!q) return true;
      return d[1].toLowerCase().includes(q) || d[3].toLowerCase().includes(q);
    });
  }, [pickerMode, pickerQuery, decosDb, comp]);

  const finderResults = useMemo(() => {
    if (pickerMode?.kind !== 'finder') return [];
    const q = finderSkill.trim().toLowerCase();
    return armorDb
      .filter((s) => (s[4] === build.cls || s[4] === 'X') && s[10].toLowerCase().includes(q))
      .slice(0, 24);
  }, [pickerMode, finderSkill, armorDb, build.cls]);

  const smartSuggestDecos = useMemo(() => {
    const out: Array<{ tree: string; need: number; deco: DecoTuple }> = [];
    for (const row of comp.skillRows) {
      if (row.active || !row.nextPositive) continue;
      const need = row.nextPositive[0] - row.pts;
      if (need > 0 && need <= 6) {
        const match = decosDb.find((d) => d[3] === row.tree && d[4] > 0 && d[2] <= Math.max(1, comp.freeSlots));
        if (match) out.push({ tree: row.tree, need, deco: match });
      }
      if (out.length >= 4) break;
    }
    return out;
  }, [comp, decosDb]);

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="panel-backlit p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex panel-well p-0.5 gap-0.5">
            {(['B', 'G'] as const).map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => onUpdateBuild({ ...build, cls })}
                className={`h-8 px-3 text-xs font-medium rounded-[2px] ${
                  build.cls === cls
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {cls === 'B' ? 'Blademaster' : 'Gunner'}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={build.title}
            onChange={(e) => onUpdateBuild({ ...build, title: e.target.value })}
            aria-label={L('Nama build', 'Build name')}
            className="panel-well h-9 px-2.5 text-xs font-semibold w-40 sm:w-48 outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setPickerMode({ kind: 'finder' });
              setPickerQuery('');
            }}
            className="keycap-btn h-8 px-2.5 text-xs inline-flex items-center gap-1"
          >
            <Sparkles size={12} /> Set Finder
          </button>
          <button
            type="button"
            onClick={() => onSaveBuildToList(build)}
            className="keycap-btn h-8 px-2.5 text-xs inline-flex items-center gap-1"
          >
            <Save size={12} /> {L('Simpan', 'Save')}
          </button>
          <button
            type="button"
            onClick={pinWholeBuild}
            className="keycap-accent h-8 px-2.5 text-xs font-medium inline-flex items-center gap-1"
          >
            <Bookmark size={12} /> {L('Pin Build', 'Pin Build')}
          </button>
          <button
            type="button"
            onClick={() => onUpdateBuild(createEmptyBuild(build.cls))}
            className="keycap-btn h-8 px-2 text-xs inline-flex items-center gap-1"
            title={L('Reset build', 'Reset build')}
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Live Telemetry / KPI Panel + Active Skills */}
        <section className="lg:col-span-5 space-y-4 lg:sticky lg:top-[74px]">
          <div className="panel-backlit p-4 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="grid grid-cols-2 gap-2.5 flex-1">
                <div className="panel-well p-2.5">
                  <div className="font-mono text-[9px] uppercase text-[var(--text-muted)]">EFR</div>
                  <div className="font-mono text-2xl font-semibold tabnum text-[var(--accent)]">
                    {comp.efr}
                  </div>
                </div>
                <div className="panel-well p-2.5">
                  <div className="font-mono text-[9px] uppercase text-[var(--text-muted)]">DEF</div>
                  <div className="font-mono text-2xl font-semibold tabnum">{comp.totalDef}</div>
                </div>
                <div className="panel-well p-2">
                  <div className="font-mono text-[9px] uppercase text-[var(--text-muted)]">RAW / AFF</div>
                  <div className="font-mono text-xs font-semibold tabnum">
                    {comp.rawAttack} / {comp.effectiveAffinity > 0 ? `+${comp.effectiveAffinity}%` : `${comp.effectiveAffinity}%`}
                  </div>
                </div>
                <div className="panel-well p-2">
                  <div className="font-mono text-[9px] uppercase text-[var(--text-muted)]">SHARP</div>
                  <div className="font-mono text-xs font-semibold">
                    {comp.sharpnessName} ({comp.sharpnessMult.toFixed(2)}×)
                  </div>
                </div>
              </div>
              <CentrifugeSlotGauge used={comp.usedSlots} total={comp.totalSlots} size={96} label="SLOTS" />
            </div>

            {/* Sharpness +0/+1/+2 toggle */}
            {build.cls === 'B' && build.weapon && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <span className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                  Handicraft Mode
                </span>
                <div className="flex panel-well p-0.5 gap-0.5">
                  {([0, 1, 2] as const).map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => onUpdateBuild({ ...build, sharpnessPlus: lv })}
                      className={`h-7 px-2.5 font-mono text-[11px] rounded-[2px] ${
                        build.sharpnessPlus === lv
                          ? 'bg-[var(--surface)] border border-[var(--border-strong)] font-semibold'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {lv === 0 ? 'Base' : `S+${lv}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Elemental Resistance Strip */}
            <div className="grid grid-cols-5 gap-1.5 font-mono text-[10px] tabnum text-center">
              {(['FIR', 'WAT', 'THU', 'ICE', 'DRG'] as const).map((lbl, i) => (
                <div key={lbl} className="panel-well py-1.5">
                  <div className="text-[9px] text-[var(--text-muted)]">{lbl}</div>
                  <div className="font-semibold">
                    {comp.totalRes[i] > 0 ? `+${comp.totalRes[i]}` : comp.totalRes[i]}
                  </div>
                </div>
              ))}
            </div>

            {/* Active Meta Modifiers */}
            {(comp.torsoUpCount > 0 || comp.hasSecretArts || comp.hasTalismanUp) && (
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {comp.torsoUpCount > 0 && (
                  <span className="px-2 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] rounded-[2px]">
                    Torso Up ×{comp.torsoUpCount}
                  </span>
                )}
                {comp.hasSecretArts && (
                  <span className="px-2 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] rounded-[2px]">
                    Secret Arts (+2)
                  </span>
                )}
                {comp.hasTalismanUp && (
                  <span className="px-2 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] rounded-[2px]">
                    Talisman Up (×2)
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Skill Points Ledger */}
          <div className="panel-backlit p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{L('Daftar Poin Skill', 'Skill Points')}</h3>
              <span className="font-mono text-[11px] tabnum text-[var(--text-muted)]">
                {comp.activeSkills.length} {L('aktif', 'active')}
              </span>
            </div>
            {comp.skillRows.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                {L('Pasang armor atau charm untuk melihat akumulasi skill.', 'Equip armor or charm to view accumulated skills.')}
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[2px] max-h-[280px] overflow-y-auto desk-scroll">
                {comp.skillRows.map((row) => (
                  <div key={row.tree} className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onInspect({ kind: 'skill', name: row.tree })}
                        className="font-medium hover:text-[var(--accent)] truncate block text-left"
                      >
                        {row.tree}
                      </button>
                      {row.active && (
                        <span
                          className={`text-[10px] font-semibold ${
                            row.isNegative ? 'text-[var(--bad)]' : 'text-[var(--ok)]'
                          }`}
                        >
                          {row.active[1]}
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabnum shrink-0 ${
                        row.active
                          ? row.isNegative
                            ? 'text-[var(--bad)]'
                            : 'text-[var(--ok)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {row.pts > 0 ? `+${row.pts}` : row.pts}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {smartSuggestDecos.length > 0 && (
              <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  {L('Saran Jewel Cepat', 'Quick Jewel Suggestions')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {smartSuggestDecos.map((s) => (
                    <button
                      key={s.tree}
                      type="button"
                      onClick={() => {
                        const slot = SLOT_ORDER.find(
                          (k) => comp.slotCapByPart[k] - comp.slotUsedByPart[k] >= s.deco[2],
                        );
                        if (slot) addDeco(slot, s.deco);
                        else onToast(L('Tidak ada slot kosong cukup.', 'No free slot big enough.'));
                      }}
                      className="keycap-btn h-7 px-2 text-[10px] font-mono"
                    >
                      + {s.deco[1]} ({s.tree} -{s.need})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Presets */}
          <div className="panel-backlit p-3 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
              {L('Preset Cepat', 'Quick Presets')}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button type="button" onClick={() => applyPreset('buja')} className="keycap-btn h-8 text-[11px]">
                LR BuJa
              </button>
              <button type="button" onClick={() => applyPreset('silversol')} className="keycap-btn h-8 text-[11px]">
                Silver Sol
              </button>
              <button type="button" onClick={() => applyPreset('neset')} className="keycap-btn h-8 text-[11px]">
                Neset
              </button>
            </div>
          </div>
        </section>

        {/* Right: 7-Slot Equipment Builder */}
        <section className="lg:col-span-7 space-y-2.5">
          {/* WEAPON SLOT */}
          <div className="panel-backlit p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 panel-well flex items-center justify-center shrink-0 text-[var(--accent)]">
                  <WeaponIcon type={build.weapon?.cls || (build.cls === 'G' ? 'hbg' : 'gs')} size={18} />
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">WEAPON</div>
                  <div className="text-sm font-semibold truncate">
                    {build.weapon ? build.weapon.name : L('Belum dipilih', 'Empty')}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPickerMode({ kind: 'weapon' });
                    setPickerQuery('');
                  }}
                  className="keycap-btn h-8 px-2.5 text-xs"
                >
                  {L('Pilih', 'Select')}
                </button>
                {build.weapon && (
                  <button
                    type="button"
                    onClick={() => onUpdateBuild({ ...build, weapon: null, decos: { ...build.decos, weapon: [] } })}
                    className="keycap-btn h-8 w-8 flex items-center justify-center"
                    aria-label="Clear weapon"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
            {build.weapon && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <SlotGlyph count={build.weapon.sl} size={10} />
                  {(build.decos.weapon || []).map((id, i) => {
                    const d = decoMap.get(id);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => removeDecoAt('weapon', i)}
                        className="font-mono text-[10px] px-1.5 py-0.5 panel-well hover:border-[var(--bad)]"
                      >
                        {d ? d[1] : id} ×
                      </button>
                    );
                  })}
                </div>
                {comp.slotCapByPart.weapon > comp.slotUsedByPart.weapon && (
                  <button
                    type="button"
                    onClick={() => {
                      setPickerMode({ kind: 'deco', slot: 'weapon' });
                      setPickerQuery('');
                    }}
                    className="keycap-btn h-7 px-2 text-[10px] inline-flex items-center gap-1"
                  >
                    <Plus size={11} /> Jewel
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 5 ARMOR SLOTS */}
          {ARMOR_PARTS.map((part) => {
            const p = build.pieces[part];
            const decos = build.decos[part] || [];
            return (
              <div key={part} className="panel-backlit p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 panel-well flex items-center justify-center shrink-0 text-[var(--text)]">
                      <ArmorPartIcon part={part} size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">{part}</div>
                      <div className="text-sm font-semibold truncate">
                        {p ? p.name : L('Kosong', 'Empty')}
                      </div>
                      {p && (
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {p.skillsStr || '—'} · Def {p.defMax}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setPickerMode({ kind: 'armor', part });
                        setPickerQuery('');
                      }}
                      className="keycap-btn h-8 px-2.5 text-xs"
                    >
                      {L('Pilih', 'Select')}
                    </button>
                    {p && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBuild({
                            ...build,
                            pieces: { ...build.pieces, [part]: null },
                            decos: { ...build.decos, [part]: [] },
                          })
                        }
                        className="keycap-btn h-8 w-8 flex items-center justify-center"
                        aria-label={`Clear ${part}`}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
                {p && p.sl > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SlotGlyph count={p.sl} size={10} />
                      {decos.map((id, i) => {
                        const d = decoMap.get(id);
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => removeDecoAt(part, i)}
                            className="font-mono text-[10px] px-1.5 py-0.5 panel-well hover:border-[var(--bad)]"
                          >
                            {d ? d[1] : id} ×
                          </button>
                        );
                      })}
                    </div>
                    {comp.slotCapByPart[part] > comp.slotUsedByPart[part] && (
                      <button
                        type="button"
                        onClick={() => {
                          setPickerMode({ kind: 'deco', slot: part });
                          setPickerQuery('');
                        }}
                        className="keycap-btn h-7 px-2 text-[10px] inline-flex items-center gap-1"
                      >
                        <Plus size={11} /> Jewel
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* CHARM / TALISMAN */}
          <div className="panel-backlit p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 panel-well flex items-center justify-center text-[var(--accent)]">
                  <ArmorPartIcon part="Charm" size={18} />
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">CHARM / TALISMAN</div>
                  <div className="text-sm font-semibold">{L('Konfigurasi Jimat', 'Charm Config')}</div>
                </div>
              </div>
              <select
                value={build.charm.sl}
                onChange={(e) =>
                  onUpdateBuild({
                    ...build,
                    charm: { ...build.charm, sl: Number(e.target.value) },
                    decos: { ...build.decos, charm: [] },
                  })
                }
                className="keycap-btn h-8 px-2 font-mono text-xs bg-[var(--surface)]"
              >
                {[0, 1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {formatSlots(n)} ({n})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex gap-1.5">
                <select
                  value={build.charm.s1}
                  onChange={(e) => onUpdateBuild({ ...build, charm: { ...build.charm, s1: e.target.value } })}
                  className="panel-well h-9 px-2 text-xs flex-1 min-w-0"
                >
                  <option value="">{L('Skill 1…', 'Skill 1…')}</option>
                  {skillNames.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <input
                  type="number"
                  value={build.charm.v1}
                  onChange={(e) => onUpdateBuild({ ...build, charm: { ...build.charm, v1: Number(e.target.value) || 0 } })}
                  className="panel-well h-9 w-16 px-2 font-mono text-xs tabnum text-center"
                />
              </div>
              <div className="flex gap-1.5">
                <select
                  value={build.charm.s2}
                  onChange={(e) => onUpdateBuild({ ...build, charm: { ...build.charm, s2: e.target.value } })}
                  className="panel-well h-9 px-2 text-xs flex-1 min-w-0"
                >
                  <option value="">{L('Skill 2…', 'Skill 2…')}</option>
                  {skillNames.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <input
                  type="number"
                  value={build.charm.v2}
                  onChange={(e) => onUpdateBuild({ ...build, charm: { ...build.charm, v2: Number(e.target.value) || 0 } })}
                  className="panel-well h-9 w-16 px-2 font-mono text-xs tabnum text-center"
                />
              </div>
            </div>

            {build.charm.sl > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <SlotGlyph count={build.charm.sl} size={10} />
                  {(build.decos.charm || []).map((id, i) => {
                    const d = decoMap.get(id);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => removeDecoAt('charm', i)}
                        className="font-mono text-[10px] px-1.5 py-0.5 panel-well hover:border-[var(--bad)]"
                      >
                        {d ? d[1] : id} ×
                      </button>
                    );
                  })}
                </div>
                {comp.slotCapByPart.charm > comp.slotUsedByPart.charm && (
                  <button
                    type="button"
                    onClick={() => {
                      setPickerMode({ kind: 'deco', slot: 'charm' });
                      setPickerQuery('');
                    }}
                    className="keycap-btn h-7 px-2 text-[10px] inline-flex items-center gap-1"
                  >
                    <Plus size={11} /> Jewel
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Saved Builds List */}
          {savedBuilds.length > 0 && (
            <div className="panel-backlit p-3.5 space-y-2">
              <h3 className="text-xs font-semibold uppercase font-mono tracking-[0.1em] text-[var(--text-muted)]">
                {L('Build Tersimpan', 'Saved Builds')} ({savedBuilds.length})
              </h3>
              <div className="space-y-1.5">
                {savedBuilds.map((sb) => (
                  <div key={sb.id} className="panel-well px-3 py-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadSavedBuild(sb)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-semibold truncate">{sb.title}</div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">
                        {sb.cls === 'B' ? 'BM' : 'GN'} · {sb.weapon?.name || 'No weapon'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedBuild(sb.id)}
                      className="keycap-btn h-7 w-7 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--bad)]"
                      aria-label="Delete saved build"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Picker Modal */}
      <AnimatePresence>
        {pickerMode && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPickerMode(null)}
              className="absolute inset-0 bg-black/50"
            />
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="relative w-full max-w-[580px] max-h-[82vh] panel-elevated flex flex-col overflow-hidden"
            >
              <div className="platinum-titlebar h-[28px] px-2 flex items-center justify-between shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => setPickerMode(null)}
                  className="platinum-box"
                  aria-label="Close dialog"
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
                <span className="px-2 bg-[var(--surface)] text-[11px] font-bold text-[var(--text)] truncate">
                  {pickerMode.kind === 'armor'
                    ? `${L('Pilih Armor', 'Select Armor')} · ${pickerMode.part}`
                    : pickerMode.kind === 'weapon'
                      ? L('Pilih Senjata', 'Select Weapon')
                      : pickerMode.kind === 'deco'
                        ? `${L('Pilih Jewel', 'Select Jewel')} · ${pickerMode.slot}`
                        : 'Set Finder'}
                </span>
                <span className="w-[14px]" />
              </div>

              {pickerMode.kind === 'weapon' && (
                <div className="px-3 py-2 border-b border-[var(--border)] flex gap-1 overflow-x-auto no-scrollbar shrink-0">
                  {WEAPON_REGISTRY.filter((w) => w.cls === build.cls).map((w) => (
                    <button
                      key={w.key}
                      type="button"
                      onClick={() => setPickerWepCls(w.key)}
                      className={`h-7 px-2.5 font-mono text-[11px] rounded-[2px] border shrink-0 ${
                        pickerWepCls === w.key
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                          : 'bg-[var(--surface-well)] border-[var(--border)]'
                      }`}
                    >
                      {w.short}
                    </button>
                  ))}
                </div>
              )}

              {pickerMode.kind === 'finder' ? (
                <div className="p-3 border-b border-[var(--border)] flex gap-2 shrink-0">
                  <select
                    value={finderSkill}
                    onChange={(e) => setFinderSkill(e.target.value)}
                    className="panel-well h-9 px-2.5 text-xs flex-1"
                  >
                    {skillNames.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-3 border-b border-[var(--border)] shrink-0">
                  <div className="flex items-center gap-2 panel-well px-2.5 h-9">
                    <Search size={14} className="text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={pickerQuery}
                      onChange={(e) => setPickerQuery(e.target.value)}
                      placeholder={L('Ketik untuk memfilter…', 'Type to filter…')}
                      className="flex-1 bg-transparent text-xs outline-none"
                      autoFocus
                    />
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto desk-scroll divide-y divide-[var(--border)]">
                {pickerMode.kind === 'armor' &&
                  armorCandidates.map((item, i) => (
                    <button
                      key={`${item.set[0]}-${i}`}
                      type="button"
                      onClick={() => {
                        const ep = buildArmorPiece(item.set, item.idx);
                        if (ep) {
                          onUpdateBuild({
                            ...build,
                            pieces: { ...build.pieces, [pickerMode.part]: ep },
                            decos: { ...build.decos, [pickerMode.part]: [] },
                          });
                        }
                        setPickerMode(null);
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-alt)]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.name}</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {item.skills || '—'} · Def {item.def}
                        </div>
                      </div>
                      <SlotGlyph count={item.slots} size={10} />
                    </button>
                  ))}

                {pickerMode.kind === 'weapon' &&
                  pickerWepList
                    .filter((w) => !pickerQuery || w.name.toLowerCase().includes(pickerQuery.toLowerCase()))
                    .slice(0, 80)
                    .map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          onUpdateBuild({
                            ...build,
                            weapon: { cls: pickerWepCls, ...w },
                            decos: { ...build.decos, weapon: [] },
                          });
                          setPickerMode(null);
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-alt)]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{w.name}</div>
                          <div className="font-mono text-[11px] tabnum text-[var(--text-muted)]">
                            Raw {w.raw} · Aff {w.aff}% · LV {w.lv}
                          </div>
                        </div>
                        <SlotGlyph count={w.sl} size={10} />
                      </button>
                    ))}

                {pickerMode.kind === 'deco' &&
                  decoCandidates.map((d) => (
                    <button
                      key={d[0]}
                      type="button"
                      onClick={() => {
                        addDeco(pickerMode.slot, d);
                        setPickerMode(null);
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-alt)]"
                    >
                      <div>
                        <div className="text-xs font-semibold">{d[1]}</div>
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">
                          {d[3]} +{d[4]}
                          {d[5] && d[6] !== 0 ? ` · ${d[5]} ${d[6]}` : ''}
                        </div>
                      </div>
                      <SlotGlyph count={d[2]} size={10} />
                    </button>
                  ))}

                {pickerMode.kind === 'finder' &&
                  finderResults.map((set) => (
                    <button
                      key={set[0]}
                      type="button"
                      onClick={() => {
                        const pieces: BuildState['pieces'] = { ...build.pieces };
                        set[12].forEach((p, idx) => {
                          pieces[p[0]] = buildArmorPiece(set, idx);
                        });
                        onUpdateBuild({ ...build, title: set[1], pieces });
                        setPickerMode(null);
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--surface-alt)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{set[1]}</span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">{set[3]}</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{set[10]}</div>
                    </button>
                  ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
