import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart3,
  Bookmark,
  ChevronDown,
  ChevronRight,
  GitBranch,
  List,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { loadWeaponClass, WEAPON_META_MAP, WEAPON_REGISTRY } from '../data/dbLoader';
import { computeWeaponEfr, formatSlots } from '../lib/mhguMath';
import type {
  CompareWeaponEntry,
  HornSong,
  InspectorTarget,
  KinsectRecord,
  LangId,
  WeaponClassKey,
  WeaponLevel,
  WeaponRecord,
  WishlistItem,
} from '../types/mhgu';
import { CentrifugeEmptyState, SharpnessBar } from './CentrifugeVisuals';
import { ElementBadgeIcon, SlotGlyph, WeaponIcon } from './Icons';

interface WeaponsViewProps {
  weaponClass: WeaponClassKey;
  onChangeClass: (cls: WeaponClassKey) => void;
  lang: LangId;
  onInspect: (target: InspectorTarget) => void;
  onPinItem: (item: WishlistItem) => void;
  onEquipWeapon: (cls: WeaponClassKey, w: WeaponRecord, lvIdx: number) => void;
}

const AMMO_NAMES = [
  'Normal',
  'Pierce',
  'Pellet',
  'Crag',
  'Clust',
  'Flaming',
  'Water',
  'Thunder',
  'Freeze',
  'Dragon',
  'Psn',
  'Para',
  'Slp',
  'Rec',
  'Exh',
];

export const WeaponsView: React.FC<WeaponsViewProps> = ({
  weaponClass,
  onChangeClass,
  lang,
  onInspect,
  onPinItem,
  onEquipWeapon,
}) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);

  const [weapons, setWeapons] = useState<WeaponRecord[]>([]);
  const [songs, setSongs] = useState<Record<string, HornSong[]> | undefined>(undefined);
  const [kinsects, setKinsects] = useState<KinsectRecord[] | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'list' | 'tree' | 'kinsects'>('list');
  const [query, setQuery] = useState('');
  const [elFilter, setElFilter] = useState('');
  const [minSlots, setMinSlots] = useState(0);
  const [sortBy, setSortBy] = useState<'efr' | 'raw' | 'aff' | 'slots' | 'name'>('efr');

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [lvMap, setLvMap] = useState<Record<string, number>>({});
  const [compare, setCompare] = useState<CompareWeaponEntry[]>([]);
  const [compareOpen, setCompareOpen] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setExpandedId(null);
    if (viewMode === 'kinsects' && weaponClass !== 'ig') setViewMode('list');
    loadWeaponClass(weaponClass)
      .then((bundle) => {
        if (!alive) return;
        setWeapons(bundle.weapons);
        setSongs(bundle.songs);
        setKinsects(bundle.kinsects);
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Failed to load weapon data');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [weaponClass]);

  const elementOptions = useMemo(() => {
    const set = new Set<string>();
    for (const w of weapons) if (w.el) set.add(w.el);
    return Array.from(set).sort();
  }, [weapons]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = weapons.filter((w) => {
      if (elFilter && w.el !== elFilter) return false;
      if (minSlots > 0 && w.slotCount < minSlots) return false;
      if (!q) return true;
      return (
        w.tree.toLowerCase().includes(q) ||
        w.evo.toLowerCase().includes(q) ||
        w.mon.toLowerCase().includes(q) ||
        w.mats.toLowerCase().includes(q) ||
        w.levels.some((lv) => lv.name.toLowerCase().includes(q))
      );
    });

    const copy = [...list];
    copy.sort((a, b) => {
      if (sortBy === 'raw') return b.maxRaw - a.maxRaw;
      if (sortBy === 'aff') return b.affinity - a.affinity;
      if (sortBy === 'slots') return b.slotCount - a.slotCount || b.maxRaw - a.maxRaw;
      if (sortBy === 'name') return a.tree.localeCompare(b.tree);
      const aEfr = computeWeaponEfr(a.maxRaw, a.affinity, a.sp2 || a.sb);
      const bEfr = computeWeaponEfr(b.maxRaw, b.affinity, b.sp2 || b.sb);
      return bEfr - aEfr;
    });
    return copy;
  }, [weapons, query, elFilter, minSlots, sortBy]);

  // Tree view grouping (real DB stores parent as { parent: string, fromLv: number } | string | null)
  const treeRoots = useMemo(() => {
    const byKey = new Map<string, WeaponRecord>();
    for (const w of filtered) byKey.set(w.baseKey, w);
    const getParentKey = (p: WeaponRecord['parent']): string | null => {
      if (!p) return null;
      return typeof p === 'string' ? p : p.parent || null;
    };
    const roots = filtered
      .filter((w) => {
        const pk = getParentKey(w.parent);
        return !pk || !byKey.has(pk);
      })
      .sort((a, b) => a.num - b.num);
    return { roots, byKey };
  }, [filtered]);

  const toggleCompare = (w: WeaponRecord) => {
    const lvIdx = lvMap[w.id] ?? Math.max(0, w.levels.length - 1);
    const lvNum = w.levels[lvIdx]?.lv || 1;
    setCompare((prev) => {
      const exists = prev.find((c) => c.cls === weaponClass && c.id === w.id);
      if (exists) return prev.filter((c) => !(c.cls === weaponClass && c.id === w.id));
      const next = [...prev, { cls: weaponClass, id: w.id, lv: lvNum }];
      return next.slice(-3);
    });
  };

  const compareData = useMemo(() => {
    return compare
      .map((entry) => {
        if (entry.cls !== weaponClass) return null;
        const w = weapons.find((x) => x.id === entry.id);
        if (!w) return null;
        const lv = w.levels.find((l) => l.lv === entry.lv) || w.levels[w.levels.length - 1];
        if (!lv) return null;
        return {
          key: `${entry.cls}-${entry.id}`,
          name: lv.name,
          raw: lv.raw,
          aff: lv.aff,
          def: lv.def,
          slots: lv.sl,
          efr: computeWeaponEfr(lv.raw, lv.aff, lv.sp2 || lv.sb),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [compare, weapons, weaponClass]);

  const maxCompareRaw = Math.max(300, ...compareData.map((d) => d.raw));
  const maxCompareEfr = Math.max(350, ...compareData.map((d) => d.efr));

  const renderWeaponCard = (w: WeaponRecord, depth = 0, visited = new Set<string>()) => {
    if (visited.has(w.id)) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(w.id);
    const isOpen = expandedId === w.id;
    const lvIdx = lvMap[w.id] ?? Math.max(0, w.levels.length - 1);
    const lv: WeaponLevel | undefined = w.levels[lvIdx];
    const inCompare = compare.some((c) => c.cls === weaponClass && c.id === w.id);
    const efr = lv ? computeWeaponEfr(lv.raw, lv.aff, lv.sp2 || lv.sb) : computeWeaponEfr(w.maxRaw, w.affinity, w.sp2 || w.sb);

    return (
      <div
        key={w.id}
        className={`relative ${depth > 0 ? 'ml-5 sm:ml-7' : ''}`}
      >
        {depth > 0 && (
          <span
            className="absolute -left-4 top-0 bottom-0 w-px bg-[var(--border-strong)]"
            aria-hidden="true"
          />
        )}
        {depth > 0 && (
          <span
            className="absolute -left-4 top-6 w-4 h-px bg-[var(--border-strong)]"
            aria-hidden="true"
          />
        )}

        <article
          className={`panel-backlit overflow-hidden transition-colors ${
            isOpen ? 'border-[var(--accent)]' : 'hover:border-[var(--border-strong)]'
          }`}
        >
          <button
            type="button"
            onClick={() => setExpandedId(isOpen ? null : w.id)}
            className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[13px] sm:text-sm font-semibold text-[var(--text)] truncate">
                  {w.tree}
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[var(--surface-well)] border border-[var(--border)] text-[var(--text-muted)] rounded-[2px]">
                  {w.rare}
                </span>
                {w.dev && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] rounded-[2px]">
                    DEVIANT
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-3 text-[11px] font-mono tabnum text-[var(--text-muted)] flex-wrap">
                <span>RAW {w.rawRange}</span>
                <span>EFR {efr}</span>
                <span>AFF {w.affinity > 0 ? `+${w.affinity}%` : `${w.affinity}%`}</span>
                {w.el && (
                  <span className="inline-flex items-center gap-1 text-[var(--text)]">
                    <ElementBadgeIcon element={w.el} size={12} />
                    {w.el} {w.ev || ''}
                  </span>
                )}
                <SlotGlyph count={w.slotCount} size={9} />
              </div>
            </div>
            <span className="text-[var(--text-muted)] shrink-0">
              {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </span>
          </button>

          <AnimatePresence initial={false}>
            {isOpen && lv && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden border-t border-[var(--border)] bg-[var(--surface-well)]/60"
              >
                <div className="p-3.5 space-y-3">
                  {/* Evolution Path + Level Selector */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{w.evo}</div>
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                      {w.levels.map((item, idx) => (
                        <button
                          key={item.lv}
                          type="button"
                          onClick={() => setLvMap((m) => ({ ...m, [w.id]: idx }))}
                          className={`h-7 px-2 font-mono text-[11px] tabnum rounded-[2px] border shrink-0 transition-colors ${
                            idx === lvIdx
                              ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          L{item.lv}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Level Stat Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="panel-backlit px-2.5 py-2">
                      <div className="font-mono text-[9px] text-[var(--text-muted)] uppercase">NAME</div>
                      <div className="text-xs font-semibold truncate">{lv.name}</div>
                    </div>
                    <div className="panel-backlit px-2.5 py-2">
                      <div className="font-mono text-[9px] text-[var(--text-muted)] uppercase">RAW</div>
                      <div className="font-mono text-sm font-semibold tabnum">{lv.raw}</div>
                    </div>
                    <div className="panel-backlit px-2.5 py-2">
                      <div className="font-mono text-[9px] text-[var(--text-muted)] uppercase">AFF / DEF</div>
                      <div className="font-mono text-sm font-semibold tabnum">
                        {lv.aff > 0 ? `+${lv.aff}%` : `${lv.aff}%`} / {lv.def}
                      </div>
                    </div>
                    <div className="panel-backlit px-2.5 py-2">
                      <div className="font-mono text-[9px] text-[var(--text-muted)] uppercase">EFR</div>
                      <div className="font-mono text-sm font-semibold tabnum text-[var(--accent)]">{efr}</div>
                    </div>
                    <div className="panel-backlit px-2.5 py-2 col-span-2 sm:col-span-1">
                      <div className="font-mono text-[9px] text-[var(--text-muted)] uppercase">SLOTS</div>
                      <div className="mt-1 flex items-center gap-2">
                        <SlotGlyph count={lv.sl} size={11} />
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {formatSlots(lv.sl)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Blademaster Sharpness */}
                  {lv.sh && (
                    <div className="panel-backlit p-2.5 space-y-1.5">
                      <SharpnessBar bar={lv.sh[0]} label="BASE" height={9} />
                      <SharpnessBar bar={lv.sh[1]} label="S+1" height={9} />
                      <SharpnessBar bar={lv.sh[2]} label="S+2" height={9} />
                    </div>
                  )}

                  {/* Gunlance Shelling / Switch Axe / CB Phial */}
                  {(lv.shl || w.shelling || lv.ph || w.phial) && (
                    <div className="flex flex-wrap gap-2 text-xs font-mono">
                      {(lv.shl || w.shelling) && (
                        <span className="panel-backlit px-2 py-1">Shelling: {lv.shl || w.shelling}</span>
                      )}
                      {(lv.ph || w.phial) && (
                        <span className="panel-backlit px-2 py-1">Phial: {lv.ph || w.phial}</span>
                      )}
                    </div>
                  )}

                  {/* Hunting Horn Notes & Songs */}
                  {weaponClass === 'hh' && (lv.nt || w.notes) && songs && (
                    <div className="panel-backlit p-2.5 space-y-1.5">
                      <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                        {L('Melodi / Lagu', 'Songs')} ({lv.nt || w.notes})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        {(songs[lv.nt || w.notes || ''] || []).map((sg, i) => (
                          <div key={i} className="panel-well px-2 py-1.5">
                            <div className="font-semibold text-[var(--text)] flex items-center justify-between gap-2">
                              <span>{sg[1]}</span>
                              <span className="font-mono text-[10px] text-[var(--accent)]">{sg[0]}</span>
                            </div>
                            <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{sg[2]}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bow Charges & Coatings */}
                  {weaponClass === 'bow' && lv.ch && (
                    <div className="panel-backlit p-2.5 space-y-2">
                      <div className="flex flex-wrap gap-2 text-xs font-mono">
                        {lv.arc && <span className="text-[var(--text-muted)]">Arc: {lv.arc}</span>}
                        {lv.ch.map((c, i) => (
                          <span
                            key={i}
                            className={`px-2 py-0.5 rounded-[2px] border ${
                              c[2]
                                ? 'border-dashed border-[var(--accent)] text-[var(--accent)]'
                                : 'border-[var(--border)] bg-[var(--surface-well)]'
                            }`}
                          >
                            C{i + 1}: {c[0]} {c[1]}
                          </span>
                        ))}
                      </div>
                      {lv.ct && lv.ct.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                          {lv.ct.map((c, i) => (
                            <span key={i} className="px-1.5 py-0.5 bg-[var(--surface-alt)] rounded-[2px]">
                              {c}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* HBG / LBG Ammo & Siege/RF */}
                  {(weaponClass === 'hbg' || weaponClass === 'lbg') && lv.am && (
                    <div className="panel-backlit p-2.5 space-y-2">
                      <div className="flex flex-wrap gap-3 font-mono text-[11px] text-[var(--text-muted)]">
                        <span>Reload: <b className="text-[var(--text)]">{lv.rl}</b></span>
                        <span>Recoil: <b className="text-[var(--text)]">{lv.rc}</b></span>
                        <span>Deviation: <b className="text-[var(--text)]">{lv.dv}</b></span>
                      </div>
                      {lv.sg && lv.sg.length > 0 && (
                        <div className="text-[11px] font-mono">
                          <span className="text-[var(--accent)] font-semibold">Siege: </span>
                          {lv.sg.join(', ')}
                        </div>
                      )}
                      {lv.rf && lv.rf.length > 0 && (
                        <div className="text-[11px] font-mono">
                          <span className="text-[var(--accent)] font-semibold">Rapid Fire: </span>
                          {lv.rf.join(', ')}
                        </div>
                      )}
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1 text-center font-mono text-[10px] tabnum">
                        {lv.am.slice(0, 10).map((val, idx) => (
                          <div key={idx} className="panel-well py-1 px-0.5">
                            <div className="text-[9px] text-[var(--text-muted)]">{AMMO_NAMES[idx]}</div>
                            <div className="font-semibold text-[var(--text)]">
                              {Array.isArray(val) ? val.join('/') : val}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Crafting & Upgrade Materials */}
                  {(lv.fg?.c?.length || lv.fg?.u?.length) ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {lv.fg?.c && lv.fg.c.length > 0 && (
                        <div className="panel-backlit p-2.5">
                          <div className="font-mono text-[10px] uppercase text-[var(--text-muted)] mb-1">
                            {L('Material Forge', 'Forge Mats')} ({lv.fg.z}z)
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {lv.fg.c.map((m, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => onInspect({ kind: 'material', name: m })}
                                className="text-[11px] px-1.5 py-0.5 bg-[var(--surface-well)] border border-[var(--border)] rounded-[2px] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {lv.fg?.u && lv.fg.u.length > 0 && (
                        <div className="panel-backlit p-2.5">
                          <div className="font-mono text-[10px] uppercase text-[var(--text-muted)] mb-1">
                            {L('Material Upgrade', 'Upgrade Mats')}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {lv.fg.u.map((m, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => onInspect({ kind: 'material', name: m })}
                                className="text-[11px] px-1.5 py-0.5 bg-[var(--surface-well)] border border-[var(--border)] rounded-[2px] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onEquipWeapon(weaponClass, w, lvIdx)}
                      className="keycap-accent h-8 px-3 text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Plus size={13} /> {L('Pasang ke Build', 'Equip in Build')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onPinItem({
                          uid: `wep-${weaponClass}-${w.id}-${lv.lv}`,
                          type: 'weapon',
                          title: lv.name,
                          sub: `${WEAPON_META_MAP[weaponClass].short} LV ${lv.lv}`,
                          mats: [...(lv.fg?.c || []), ...(lv.fg?.u || [])],
                          meta: { cls: weaponClass, id: w.id, lv: lv.lv },
                        })
                      }
                      className="keycap-btn h-8 px-3 text-xs inline-flex items-center gap-1.5"
                    >
                      <Bookmark size={12} /> Pin
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(w)}
                      className={`h-8 px-3 text-xs inline-flex items-center gap-1.5 rounded-[2px] border ${
                        inCompare
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)] font-medium'
                          : 'keycap-btn'
                      }`}
                    >
                      <BarChart3 size={12} /> {inCompare ? L('Batal Banding', 'Remove') : L('Bandingkan', 'Compare')}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </article>

        {/* Render tree children recursively with cycle guard */}
        {viewMode === 'tree' && w.branches && w.branches.length > 0 && depth < 5 && (
          <div className="mt-2 space-y-2">
            {w.branches.map((br) => {
              const child = treeRoots.byKey.get(br.to);
              if (!child || nextVisited.has(child.id)) return null;
              return renderWeaponCard(child, depth + 1, nextVisited);
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* PSP XMB-Inspired Horizontal Weapon-Class Selector Strip */}
      <div className="panel-backlit px-2 py-2.5 overflow-x-auto no-scrollbar" role="tablist" aria-label="Weapon classes">
        <div className="flex items-center gap-1.5 min-w-max">
          {WEAPON_REGISTRY.map((wm) => {
            const active = wm.key === weaponClass;
            return (
              <button
                key={wm.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeClass(wm.key)}
                className={`relative h-[58px] min-w-[66px] px-2.5 flex flex-col items-center justify-center gap-1 rounded-[2px] transition-all ${
                  active
                    ? 'text-[var(--accent)] scale-[1.03]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)] opacity-80 hover:opacity-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="xmb-active-plate"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-[var(--surface-well)] border border-[var(--accent)] rounded-[2px]"
                  />
                )}
                <span className="relative z-10">
                  <WeaponIcon type={wm.key} size={active ? 22 : 18} />
                </span>
                <span className="relative z-10 font-mono text-[10px] font-semibold tracking-[0.06em]">
                  {wm.short}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls & View Mode Bar */}
      <div className="panel-backlit p-3 flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
        <div className="flex-1 flex items-center gap-2 panel-well px-2.5 h-9">
          <Search size={14} className="text-[var(--text-muted)] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={L(
              `Cari ${WEAPON_META_MAP[weaponClass].nameEn}, monster, atau bahan…`,
              `Search ${WEAPON_META_MAP[weaponClass].nameEn}, monster, or material…`,
            )}
            className="flex-1 bg-transparent text-xs outline-none placeholder:text-[var(--text-muted)]"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={13} className="text-[var(--text-muted)]" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {elementOptions.length > 0 && (
            <select
              value={elFilter}
              onChange={(e) => setElFilter(e.target.value)}
              className="keycap-btn h-9 px-2 text-xs bg-[var(--surface)]"
              aria-label="Filter element"
            >
              <option value="">{L('Semua Elemen', 'All Elements')}</option>
              {elementOptions.map((el) => (
                <option key={el} value={el}>
                  {el}
                </option>
              ))}
            </select>
          )}
          <select
            value={minSlots}
            onChange={(e) => setMinSlots(Number(e.target.value))}
            className="keycap-btn h-9 px-2 text-xs bg-[var(--surface)]"
            aria-label="Minimum slots"
          >
            <option value={0}>{L('Slot Bebas', 'Any Slots')}</option>
            <option value={1}>1+ Slot</option>
            <option value={2}>2+ Slots</option>
            <option value={3}>3 Slots</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="keycap-btn h-9 px-2 text-xs bg-[var(--surface)]"
            aria-label="Sort weapons"
          >
            <option value="efr">{L('Urut: EFR', 'Sort: EFR')}</option>
            <option value="raw">{L('Urut: Raw', 'Sort: Raw')}</option>
            <option value="aff">{L('Urut: Affinity', 'Sort: Affinity')}</option>
            <option value="slots">{L('Urut: Slot', 'Sort: Slots')}</option>
            <option value="name">{L('Urut: Nama', 'Sort: Name')}</option>
          </select>

          <div className="flex panel-well p-0.5 gap-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`h-8 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 rounded-[2px] ${
                viewMode === 'list' ? 'bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <List size={13} /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              className={`h-8 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 rounded-[2px] ${
                viewMode === 'tree' ? 'bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <GitBranch size={13} /> Tree
            </button>
            {weaponClass === 'ig' && kinsects && (
              <button
                type="button"
                onClick={() => setViewMode('kinsects')}
                className={`h-8 px-2.5 text-[11px] font-medium rounded-[2px] ${
                  viewMode === 'kinsects' ? 'bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)]' : 'text-[var(--text-muted)]'
                }`}
              >
                Kinsect
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Comparison Tray & Bar Chart */}
      {compareData.length > 0 && (
        <section className="panel-backlit p-3.5 space-y-3 border-[var(--accent)]">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCompareOpen((v) => !v)}
              className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]"
            >
              <BarChart3 size={14} className="text-[var(--accent)]" />
              {L(`Perbandingan Senjata (${compareData.length}/3)`, `Weapon Comparison (${compareData.length}/3)`)}
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCompareOpen((v) => !v)}
                className="keycap-btn h-7 px-2 text-[11px]"
              >
                {compareOpen ? L('Ringkas', 'Collapse') : L('Tampilkan Grafik', 'Show Chart')}
              </button>
              <button
                type="button"
                onClick={() => setCompare([])}
                className="keycap-btn h-7 px-2 text-[11px]"
              >
                {L('Hapus', 'Clear')}
              </button>
            </div>
          </div>

          {compareOpen && (
            <div className="space-y-2.5">
              {compareData.map((d) => (
                <div key={d.key} className="panel-well p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text)] truncate pr-2">{d.name}</span>
                    <span className="font-mono text-[11px] tabnum text-[var(--text-muted)] shrink-0">
                      Raw {d.raw} · Aff {d.aff > 0 ? `+${d.aff}%` : `${d.aff}%`} · EFR {d.efr}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-8 font-mono text-[10px] text-[var(--text-muted)]">RAW</span>
                      <div className="flex-1 h-2 bg-[var(--surface-alt)] rounded-[1px] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, (d.raw / maxCompareRaw) * 100)}%` }}
                          transition={{ duration: 0.35 }}
                          className="h-full bg-[var(--text-muted)]"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-8 font-mono text-[10px] text-[var(--accent)]">EFR</span>
                      <div className="flex-1 h-2 bg-[var(--surface-alt)] rounded-[1px] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, (d.efr / maxCompareEfr) * 100)}%` }}
                          transition={{ duration: 0.35 }}
                          className="h-full bg-[var(--accent)]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Content */}
      {loading ? (
        <div className="space-y-2 animate-pulse">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[68px] panel-backlit opacity-60" />
          ))}
        </div>
      ) : error ? (
        <CentrifugeEmptyState title={L('Gagal memuat database senjata', 'Failed to load weapon data')} description={error} />
      ) : viewMode === 'kinsects' && kinsects ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {kinsects.map((k, idx) => (
            <div key={idx} className="panel-backlit p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{k.name}</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[var(--surface-well)] border border-[var(--border)]">
                  {k.type}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 font-mono text-xs tabnum text-center">
                <div className="panel-well py-1">PWR {k.power}</div>
                <div className="panel-well py-1">WGT {k.weight}</div>
                <div className="panel-well py-1">SPD {k.speed}</div>
              </div>
              {k.skills.length > 0 && (
                <div className="text-[11px] text-[var(--text-muted)]">{k.skills.join(' · ')}</div>
              )}
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <CentrifugeEmptyState
          title={L('Tidak ada senjata cocok', 'No weapons match')}
          description={L('Coba ubah kata kunci pencarian atau filter elemen/slot.', 'Try adjusting your search query or filters.')}
        />
      ) : viewMode === 'tree' ? (
        <div className="space-y-2.5">{treeRoots.roots.slice(0, 60).map((w) => renderWeaponCard(w, 0))}</div>
      ) : (
        <div className="space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] px-1">
            {filtered.length} {L('senjata ditemukan', 'weapons')}
          </div>
          {filtered.slice(0, 80).map((w) => renderWeaponCard(w, 0))}
        </div>
      )}
    </div>
  );
};
