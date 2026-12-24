import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Plus, X } from 'lucide-react';
import {
  loadArmor,
  loadDecos,
  loadItems,
  loadMonsters,
  loadSkills,
  loadWeaponClass,
} from '../data/dbLoader';
import { buildArmorPiece, formatSlots, parseMatLine, parseSkillString } from '../lib/mhguMath';
import type {
  ArmorPart,
  ArmorSetTuple,
  DecoTuple,
  InspectorTarget,
  ItemTuple,
  LangId,
  MonsterRecord,
  SkillRecord,
  WeaponClassKey,
  WeaponRecord,
  WishlistItem,
} from '../types/mhgu';
import { SharpnessBar } from './CentrifugeVisuals';
import { ArmorPartIcon, SlotGlyph, WeaponIcon } from './Icons';

interface InspectorDrawerProps {
  target: InspectorTarget;
  lang: LangId;
  onClose: () => void;
  onInspect: (t: InspectorTarget) => void;
  onPinItem: (item: WishlistItem) => void;
  onEquipWeapon: (cls: WeaponClassKey, w: WeaponRecord, lvIdx: number) => void;
  onEquipArmorPiece: (set: ArmorSetTuple, partIdx: number) => void;
  onOpenMonster: (monsterId: string) => void;
}

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  target,
  lang,
  onClose,
  onInspect,
  onPinItem,
  onEquipWeapon,
  onEquipArmorPiece,
  onOpenMonster,
}) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);

  const [itemsDb, setItemsDb] = useState<ItemTuple[] | null>(null);
  const [skillsDb, setSkillsDb] = useState<SkillRecord[] | null>(null);
  const [decosDb, setDecosDb] = useState<DecoTuple[] | null>(null);
  const [armorDb, setArmorDb] = useState<ArmorSetTuple[] | null>(null);
  const [monDb, setMonDb] = useState<MonsterRecord[] | null>(null);
  const [weaponRec, setWeaponRec] = useState<{ cls: WeaponClassKey; w: WeaponRecord; lvIdx: number } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!target) return;
    let alive = true;
    setLoading(true);
    setWeaponRec(null);

    const run = async () => {
      try {
        if (target.kind === 'material') {
          const [it] = await Promise.all([loadItems(), loadMonsters().catch(() => [])]);
          if (alive) setItemsDb(it);
        } else if (target.kind === 'skill') {
          const [sk, dc, ar] = await Promise.all([loadSkills(), loadDecos(), loadArmor()]);
          if (alive) {
            setSkillsDb(sk);
            setDecosDb(dc);
            setArmorDb(ar);
          }
        } else if (target.kind === 'deco') {
          const dc = await loadDecos();
          if (alive) setDecosDb(dc);
        } else if (target.kind === 'armor') {
          const ar = await loadArmor();
          if (alive) setArmorDb(ar);
        } else if (target.kind === 'monster') {
          const mo = await loadMonsters();
          if (alive) setMonDb(mo);
        } else if (target.kind === 'weapon') {
          const bundle = await loadWeaponClass(target.cls);
          const found = bundle.weapons.find((x) => x.id === target.id);
          if (alive && found) {
            const idx = Math.max(
              0,
              Math.min(found.levels.length - 1, target.lv !== undefined ? target.lv - 1 : found.levels.length - 1),
            );
            setWeaponRec({ cls: target.cls, w: found, lvIdx: idx });
          }
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    run();
    return () => {
      alive = false;
    };
  }, [target]);

  const materialMatch = useMemo(() => {
    if (target?.kind !== 'material' || !itemsDb) return null;
    const clean = parseMatLine(target.name).name.toLowerCase();
    return (
      itemsDb.find((x) => x[1].toLowerCase() === clean) ||
      itemsDb.find((x) => x[1].toLowerCase().includes(clean)) ||
      null
    );
  }, [target, itemsDb]);

  const skillMatch = useMemo(() => {
    if (target?.kind !== 'skill' || !skillsDb) return null;
    const q = target.name.toLowerCase();
    return (
      skillsDb.find((s) => s.n.toLowerCase() === q) ||
      skillsDb.find((s) => s.l.some((lv) => lv[1].toLowerCase() === q)) ||
      null
    );
  }, [target, skillsDb]);

  const skillDecos = useMemo(() => {
    if (!skillMatch || !decosDb) return [];
    return decosDb.filter((d) => d[3] === skillMatch.n || d[5] === skillMatch.n).slice(0, 8);
  }, [skillMatch, decosDb]);

  const skillArmors = useMemo(() => {
    if (!skillMatch || !armorDb) return [];
    const targetName = skillMatch.n;
    return armorDb
      .filter((set) => {
        if (targetName in parseSkillString(set[10])) return true;
        return set[12].some((p) => targetName in parseSkillString(p[5]));
      })
      .slice(0, 8);
  }, [skillMatch, armorDb]);

  const decoMatch = useMemo(() => {
    if (target?.kind !== 'deco' || !decosDb) return null;
    return decosDb.find((d) => d[0] === target.id) || null;
  }, [target, decosDb]);

  const armorMatch = useMemo(() => {
    if (target?.kind !== 'armor' || !armorDb) return null;
    return armorDb.find((a) => a[0] === target.id) || null;
  }, [target, armorDb]);

  const monMatch = useMemo(() => {
    if (target?.kind !== 'monster' || !monDb) return null;
    return monDb.find((m) => m.id === target.id) || null;
  }, [target, monDb]);

  if (!target) return null;

  const headerTitle =
    target.kind === 'material'
      ? L('Inspektor Material', 'Material Inspector')
      : target.kind === 'skill'
        ? L('Inspektor Skill', 'Skill Inspector')
        : target.kind === 'weapon'
          ? L('Detail Senjata', 'Weapon Inspector')
          : target.kind === 'armor'
            ? L('Detail Armor', 'Armor Inspector')
            : target.kind === 'deco'
              ? L('Detail Jewel', 'Jewel Inspector')
              : L('Ringkasan Monster', 'Monster Summary');

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="platinum-titlebar h-[26px] px-2 flex items-center justify-between gap-2 shrink-0 select-none">
        <button
          type="button"
          onClick={onClose}
          className="platinum-box"
          aria-label={L('Tutup inspektor', 'Close inspector')}
        >
          <X size={10} strokeWidth={2.5} />
        </button>
        <span className="px-2 bg-[var(--surface)] text-[11px] font-bold tracking-tight text-[var(--text)] truncate">
          {headerTitle}
        </span>
        <span className="w-[14px]" />
      </div>

      <div className="flex-1 overflow-y-auto desk-scroll p-4 space-y-4">
        {loading && (
          <div className="space-y-2.5 animate-pulse">
            <div className="h-5 w-2/3 bg-[var(--surface-alt)] rounded-[2px]" />
            <div className="h-16 w-full bg-[var(--surface-alt)] rounded-[2px]" />
            <div className="h-24 w-full bg-[var(--surface-alt)] rounded-[2px]" />
          </div>
        )}

        {/* MATERIAL */}
        {!loading && target.kind === 'material' && (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold tracking-tight text-[var(--text)]">
                  {materialMatch ? materialMatch[1] : parseMatLine(target.name).name}
                </h3>
                {materialMatch && (
                  <p className="mt-1 font-mono text-[11px] tabnum text-[var(--text-muted)]">
                    Carry {materialMatch[2]} · Sell {materialMatch[3]}z
                    {materialMatch[4] > 0 ? ` · Max ${materialMatch[4]}%` : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  onPinItem({
                    uid: `item-${target.name.toLowerCase()}`,
                    type: 'item',
                    title: materialMatch ? materialMatch[1] : parseMatLine(target.name).name,
                    sub: materialMatch && materialMatch[4] ? `Max ${materialMatch[4]}%` : 'Material',
                    mats: [`${materialMatch ? materialMatch[1] : parseMatLine(target.name).name} x1`],
                  })
                }
                className="keycap-btn h-8 px-2.5 flex items-center gap-1.5 text-[11px] shrink-0"
              >
                <Bookmark size={12} /> Pin
              </button>
            </div>

            {!materialMatch ? (
              <div className="panel-well p-3 text-xs text-[var(--text-muted)]">
                {L(
                  'Data drop detail belum ditemukan untuk item ini.',
                  'Detailed drop data not found for this item.',
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {materialMatch[5].length > 0 && (
                  <div>
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                      {L('Drop Monster', 'Monster Drops')} ({materialMatch[5].length})
                    </h4>
                    <div className="panel-backlit divide-y divide-[var(--border)]">
                      {[...materialMatch[5]]
                        .sort((a, b) => b[4] - a[4])
                        .slice(0, 14)
                        .map((row, idx) => (
                          <div key={idx} className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-medium text-[var(--text)] truncate">{row[1]}</div>
                              <div className="text-[11px] text-[var(--text-muted)] truncate">
                                {row[0]}-Rank · {row[2]}
                              </div>
                            </div>
                            <div className="font-mono text-xs tabnum text-right shrink-0">
                              <span className="font-semibold text-[var(--accent)]">{row[4]}%</span>
                              <span className="block text-[10px] text-[var(--text-muted)]">x{row[3]}</span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {materialMatch[7].length > 0 && (
                  <div>
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                      {L('Gather / Tambang', 'Map Gather')} ({materialMatch[7].length})
                    </h4>
                    <div className="panel-backlit divide-y divide-[var(--border)]">
                      {[...materialMatch[7]]
                        .sort((a, b) => b[6] - a[6])
                        .slice(0, 10)
                        .map((row, idx) => (
                          <div key={idx} className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-medium text-[var(--text)] truncate">
                                {row[1]} ({row[2]})
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {row[0]}-Rank{row[3] ? ` · ${row[3]}` : ''}
                              </div>
                            </div>
                            <span className="font-mono text-xs tabnum font-semibold text-[var(--text)] shrink-0">
                              {row[6]}%
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {materialMatch[6].length > 0 && (
                  <div>
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                      {L('Reward Quest', 'Quest Rewards')} ({materialMatch[6].length})
                    </h4>
                    <div className="panel-backlit divide-y divide-[var(--border)]">
                      {[...materialMatch[6]]
                        .sort((a, b) => b[3] - a[3])
                        .slice(0, 8)
                        .map((row, idx) => (
                          <div key={idx} className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-medium text-[var(--text)] truncate">{row[0]}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">{row[1]}</div>
                            </div>
                            <span className="font-mono text-xs tabnum font-semibold shrink-0">
                              {row[3]}%
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* SKILL */}
        {!loading && target.kind === 'skill' && (
          <>
            <div>
              <h3 className="text-base font-semibold tracking-tight text-[var(--text)]">
                {skillMatch ? skillMatch.n : target.name}
              </h3>
              {skillMatch && (
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {skillMatch.c}
                </p>
              )}
            </div>

            {skillMatch ? (
              <>
                <div className="panel-backlit divide-y divide-[var(--border)]">
                  {[...skillMatch.l]
                    .sort((a, b) => b[0] - a[0])
                    .map(([pts, nm, desc], idx) => (
                      <div key={idx} className="p-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text)]">{nm}</span>
                          <span
                            className={`font-mono text-[11px] tabnum font-semibold px-1.5 py-0.5 rounded-[2px] ${
                              pts > 0
                                ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                                : 'bg-[var(--bad-soft)] text-[var(--bad)]'
                            }`}
                          >
                            {pts > 0 ? `+${pts}` : pts}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">{desc}</p>
                      </div>
                    ))}
                </div>

                {skillDecos.length > 0 && (
                  <div>
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                      {L('Jewel Terkait', 'Related Jewels')}
                    </h4>
                    <div className="space-y-1.5">
                      {skillDecos.map((d) => (
                        <button
                          key={d[0]}
                          type="button"
                          onClick={() => onInspect({ kind: 'deco', id: d[0] })}
                          className="w-full panel-backlit px-2.5 py-2 flex items-center justify-between text-xs hover:border-[var(--border-strong)] text-left"
                        >
                          <span className="font-medium text-[var(--text)]">{d[1]}</span>
                          <span className="font-mono text-[11px] tabnum text-[var(--text-muted)]">
                            {formatSlots(d[2])} · {d[3] === skillMatch.n ? `+${d[4]}` : `${d[6]}`}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {skillArmors.length > 0 && (
                  <div>
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1.5">
                      {L('Contoh Set Armor', 'Sample Armor Sets')}
                    </h4>
                    <div className="space-y-1.5">
                      {skillArmors.map((set) => (
                        <button
                          key={set[0]}
                          type="button"
                          onClick={() => onInspect({ kind: 'armor', id: set[0] })}
                          className="w-full panel-backlit px-2.5 py-2 flex items-center justify-between text-xs hover:border-[var(--border-strong)] text-left"
                        >
                          <span className="font-medium text-[var(--text)] truncate pr-2">{set[1]}</span>
                          <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                            {set[3]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="panel-well p-3 text-xs text-[var(--text-muted)]">
                {L('Skill tidak ditemukan di database.', 'Skill not found in database.')}
              </div>
            )}
          </>
        )}

        {/* DECO */}
        {!loading && target.kind === 'deco' && decoMatch && (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[var(--text)]">{decoMatch[1]}</h3>
                <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <SlotGlyph count={decoMatch[2]} />
                  <span className="font-mono text-[11px]">{decoMatch[2]} slot</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onPinItem({
                    uid: `deco-${decoMatch[0]}`,
                    type: 'deco',
                    title: decoMatch[1],
                    sub: `${decoMatch[3]} +${decoMatch[4]}`,
                    mats: (decoMatch[7]?.[0]?.[1] || []).map(([n, q]) => `${n} x${q}`),
                  })
                }
                className="keycap-btn h-8 px-2.5 flex items-center gap-1.5 text-[11px]"
              >
                <Bookmark size={12} /> Pin
              </button>
            </div>
            <div className="panel-backlit p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => onInspect({ kind: 'skill', name: decoMatch[3] })}
                  className="underline decoration-dotted hover:text-[var(--accent)]"
                >
                  {decoMatch[3]}
                </button>
                <span className="font-mono font-semibold tabnum text-[var(--ok)]">+{decoMatch[4]}</span>
              </div>
              {decoMatch[5] && decoMatch[6] !== 0 && (
                <div className="flex justify-between">
                  <button
                    type="button"
                    onClick={() => onInspect({ kind: 'skill', name: decoMatch[5] })}
                    className="underline decoration-dotted hover:text-[var(--accent)]"
                  >
                    {decoMatch[5]}
                  </button>
                  <span className="font-mono font-semibold tabnum text-[var(--bad)]">{decoMatch[6]}</span>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <h4 className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {L('Resep Crafting', 'Crafting Recipes')}
              </h4>
              {decoMatch[7].map((rec, i) => (
                <div key={i} className="panel-backlit p-2.5 space-y-1">
                  <div className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
                    Recipe {rec[0]}
                  </div>
                  {rec[1].map(([mName, qty], j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => onInspect({ kind: 'material', name: mName })}
                      className="w-full flex justify-between text-xs py-0.5 hover:text-[var(--accent)] text-left"
                    >
                      <span className="underline decoration-dotted">{mName}</span>
                      <span className="font-mono tabnum">x{qty}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        {/* WEAPON */}
        {!loading && target.kind === 'weapon' && weaponRec && (
          <>
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 panel-well flex items-center justify-center shrink-0 text-[var(--accent)]">
                <WeaponIcon type={weaponRec.cls} size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold leading-tight text-[var(--text)]">
                  {weaponRec.w.levels[weaponRec.lvIdx]?.name || weaponRec.w.tree}
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                  {weaponRec.cls.toUpperCase()} · {weaponRec.w.rare} · LV {weaponRec.w.levels[weaponRec.lvIdx]?.lv}
                </p>
              </div>
            </div>

            {(() => {
              const lv = weaponRec.w.levels[weaponRec.lvIdx];
              if (!lv) return null;
              return (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="panel-well p-2 text-center">
                      <div className="font-mono text-[9px] text-[var(--text-muted)] uppercase">RAW</div>
                      <div className="font-mono text-sm font-semibold tabnum">{lv.raw}</div>
                    </div>
                    <div className="panel-well p-2 text-center">
                      <div className="font-mono text-[9px] text-[var(--text-muted)] uppercase">AFF</div>
                      <div className="font-mono text-sm font-semibold tabnum">
                        {lv.aff > 0 ? `+${lv.aff}%` : `${lv.aff}%`}
                      </div>
                    </div>
                    <div className="panel-well p-2 text-center">
                      <div className="font-mono text-[9px] text-[var(--text-muted)] uppercase">SLOTS</div>
                      <div className="mt-0.5 flex justify-center">
                        <SlotGlyph count={lv.sl} size={10} />
                      </div>
                    </div>
                  </div>
                  {lv.sh && (
                    <div className="panel-backlit p-2.5 space-y-1.5">
                      <SharpnessBar bar={lv.sh[0]} label="BASE" height={8} />
                      <SharpnessBar bar={lv.sh[1]} label="S+1" height={8} />
                      <SharpnessBar bar={lv.sh[2]} label="S+2" height={8} />
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onEquipWeapon(weaponRec.cls, weaponRec.w, weaponRec.lvIdx)}
                      className="keycap-accent flex-1 h-9 text-xs font-medium flex items-center justify-center gap-1.5"
                    >
                      <Plus size={14} /> {L('Pasang ke Build', 'Equip in Build')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onPinItem({
                          uid: `wep-${weaponRec.cls}-${weaponRec.w.id}-${lv.lv}`,
                          type: 'weapon',
                          title: lv.name,
                          sub: `${weaponRec.cls.toUpperCase()} LV ${lv.lv}`,
                          mats: [...(lv.fg?.c || []), ...(lv.fg?.u || [])],
                          meta: { cls: weaponRec.cls, id: weaponRec.w.id, lv: lv.lv },
                        })
                      }
                      className="keycap-btn h-9 px-3 text-xs flex items-center gap-1.5"
                    >
                      <Bookmark size={13} /> Pin
                    </button>
                  </div>
                </>
              );
            })()}
          </>
        )}

        {/* ARMOR */}
        {!loading && target.kind === 'armor' && armorMatch && (
          <>
            <div>
              <h3 className="text-base font-semibold text-[var(--text)]">{armorMatch[1]}</h3>
              <p className="mt-0.5 font-mono text-[11px] tabnum text-[var(--text-muted)]">
                {armorMatch[3]} · {armorMatch[4] === 'B' ? 'Blademaster' : armorMatch[4] === 'G' ? 'Gunner' : 'All'} · Def {armorMatch[7]}
              </p>
            </div>
            <div className="space-y-2">
              {armorMatch[12].map((piece, idx) => {
                const ep = buildArmorPiece(armorMatch, idx);
                return (
                  <div key={idx} className="panel-backlit p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)] min-w-0">
                        <ArmorPartIcon part={piece[0] as ArmorPart} size={14} className="text-[var(--accent)] shrink-0" />
                        <span className="truncate">{piece[1]}</span>
                      </span>
                      <SlotGlyph count={ep?.sl || 0} size={9} />
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{piece[5] || '—'}</div>
                    <div className="flex gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onEquipArmorPiece(armorMatch, idx)}
                        className="keycap-btn h-7 px-2 text-[11px] flex items-center gap-1"
                      >
                        <Plus size={12} /> Build
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPinItem({
                            uid: `arm-${armorMatch[0]}-${piece[0]}`,
                            type: 'armor',
                            title: piece[1],
                            sub: `${armorMatch[1]} · ${piece[0]}`,
                            mats: piece[7] || [],
                          })
                        }
                        className="keycap-btn h-7 px-2 text-[11px] flex items-center gap-1"
                      >
                        <Bookmark size={11} /> Pin
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* MONSTER */}
        {!loading && target.kind === 'monster' && monMatch && (
          <>
            <div>
              <h3 className="text-base font-semibold text-[var(--text)]">{monMatch.name}</h3>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                {monMatch.lg ? L('Monster Besar', 'Large Monster') : L('Monster Kecil', 'Small Monster')}
              </p>
            </div>
            {monMatch.hd[0]?.p.length ? (
              <div className="panel-backlit overflow-hidden">
                <table className="w-full text-[11px] font-mono tabnum">
                  <thead className="bg-[var(--surface-alt)] border-b border-[var(--border)]">
                    <tr>
                      <th className="py-1.5 px-2 text-left font-sans font-semibold">{L('Bagian', 'Part')}</th>
                      <th className="py-1.5 px-1 text-center">CUT</th>
                      <th className="py-1.5 px-1 text-center">IMP</th>
                      <th className="py-1.5 px-1 text-center">SHT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {monMatch.hd[0].p.slice(0, 8).map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-2 font-sans font-medium text-[var(--text)]">{row[0]}</td>
                        <td className={`py-1.5 px-1 text-center ${row[1] >= 45 ? 'font-semibold text-[var(--accent)]' : ''}`}>
                          {row[1]}
                        </td>
                        <td className={`py-1.5 px-1 text-center ${row[2] >= 45 ? 'font-semibold text-[var(--accent)]' : ''}`}>
                          {row[2]}
                        </td>
                        <td className={`py-1.5 px-1 text-center ${row[3] >= 45 ? 'font-semibold text-[var(--accent)]' : ''}`}>
                          {row[3]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => onOpenMonster(monMatch.id)}
              className="keycap-accent w-full h-9 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <ExternalLink size={13} /> {L('Buka Hunter Notes', 'Open Hunter Notes')}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
