import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bookmark, ChevronDown, ChevronRight, Plus, Search, X } from 'lucide-react';
import { loadArmor } from '../data/dbLoader';
import { buildArmorPiece, countSlotsFromStr, parseMaxDef, parseSkillEntries } from '../lib/mhguMath';
import type {
  ArmorPart,
  ArmorSetTuple,
  InspectorTarget,
  LangId,
  WishlistItem,
} from '../types/mhgu';
import { CentrifugeEmptyState } from './CentrifugeVisuals';
import { ArmorPartIcon, SlotGlyph } from './Icons';

interface ArmorViewProps {
  lang: LangId;
  onInspect: (t: InspectorTarget) => void;
  onPinItem: (item: WishlistItem) => void;
  onEquipArmorPiece: (set: ArmorSetTuple, partIdx: number) => void;
}

export const ArmorView: React.FC<ArmorViewProps> = ({
  lang,
  onInspect,
  onPinItem,
  onEquipArmorPiece,
}) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);

  const [armorDb, setArmorDb] = useState<ArmorSetTuple[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [clsFilter, setClsFilter] = useState<'ALL' | 'B' | 'G' | 'X'>('ALL');
  const [rareFilter, setRareFilter] = useState('ALL');
  const [minSlots, setMinSlots] = useState(0);
  const [sortBy, setSortBy] = useState<'def' | 'rare' | 'slots' | 'name'>('def');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [limit, setLimit] = useState(48);

  useEffect(() => {
    let alive = true;
    loadArmor()
      .then((data) => {
        if (alive) setArmorDb(data);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const rareOptions = useMemo(() => {
    const s = new Set<string>();
    for (const a of armorDb) if (a[3]) s.add(a[3]);
    return Array.from(s).sort((a, b) => {
      const na = parseInt((a.match(/\d+/) || ['99'])[0], 10);
      const nb = parseInt((b.match(/\d+/) || ['99'])[0], 10);
      return na - nb || a.localeCompare(b);
    });
  }, [armorDb]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = armorDb.filter((a) => {
      if (clsFilter !== 'ALL' && a[4] !== clsFilter && a[4] !== 'X') return false;
      if (rareFilter !== 'ALL' && a[3] !== rareFilter) return false;
      if (minSlots > 0 && a[9] < minSlots) return false;
      if (!q) return true;
      return (
        a[1].toLowerCase().includes(q) ||
        a[10].toLowerCase().includes(q) ||
        a[12].some((p) => p[1].toLowerCase().includes(q) || p[5].toLowerCase().includes(q))
      );
    });
    const copy = [...list];
    copy.sort((a, b) => {
      if (sortBy === 'rare') return b[2] - a[2] || parseMaxDef(b[7]) - parseMaxDef(a[7]);
      if (sortBy === 'slots') return b[9] - a[9] || parseMaxDef(b[7]) - parseMaxDef(a[7]);
      if (sortBy === 'name') return a[1].localeCompare(b[1]);
      return parseMaxDef(b[7]) - parseMaxDef(a[7]);
    });
    return copy;
  }, [armorDb, query, clsFilter, rareFilter, minSlots, sortBy]);

  const extractSkillEntries = (skillStr: string) => parseSkillEntries(skillStr);

  return (
    <div className="space-y-4">
      <div className="panel-backlit p-3 flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
        <div className="flex-1 flex items-center gap-2 panel-well px-2.5 h-9">
          <Search size={14} className="text-[var(--text-muted)] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(48);
            }}
            placeholder={L('Cari nama set armor, bagian, atau skill…', 'Search armor set, piece, or skill…')}
            className="flex-1 bg-transparent text-xs outline-none placeholder:text-[var(--text-muted)]"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={13} className="text-[var(--text-muted)]" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex panel-well p-0.5 gap-0.5">
            {(['ALL', 'B', 'G', 'X'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setClsFilter(code)}
                className={`h-8 px-2.5 font-mono text-[11px] rounded-[2px] ${
                  clsFilter === code
                    ? 'bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {code === 'ALL' ? 'ALL' : code === 'B' ? 'BM' : code === 'G' ? 'GN' : 'EX'}
              </button>
            ))}
          </div>

          <select
            value={rareFilter}
            onChange={(e) => setRareFilter(e.target.value)}
            className="keycap-btn h-9 px-2 text-xs bg-[var(--surface)]"
            aria-label="Filter rarity"
          >
            <option value="ALL">{L('Semua Rare', 'All Rare')}</option>
            {rareOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            value={minSlots}
            onChange={(e) => setMinSlots(Number(e.target.value))}
            className="keycap-btn h-9 px-2 text-xs bg-[var(--surface)]"
            aria-label="Minimum slots"
          >
            <option value={0}>{L('Slot Bebas', 'Any Slots')}</option>
            <option value={3}>3+ Slots</option>
            <option value={6}>6+ Slots</option>
            <option value={9}>9+ Slots</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="keycap-btn h-9 px-2 text-xs bg-[var(--surface)]"
            aria-label="Sort armor"
          >
            <option value="def">{L('Urut: Def', 'Sort: Def')}</option>
            <option value="rare">{L('Urut: Rare', 'Sort: Rare')}</option>
            <option value="slots">{L('Urut: Slots', 'Sort: Slots')}</option>
            <option value="name">{L('Urut: Nama', 'Sort: Name')}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 animate-pulse">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-[88px] panel-backlit opacity-60" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <CentrifugeEmptyState
          title={L('Set armor tidak ditemukan', 'No armor sets found')}
          description={L('Coba ubah filter kelas, rarity, atau kata kunci skill.', 'Try changing class, rarity, or skill keyword.')}
        />
      ) : (
        <>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] px-1">
            {filtered.length} {L('set armor', 'armor sets')}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-start">
            {filtered.slice(0, limit).map((set) => {
              const isOpen = expandedId === set[0];
              const skills = extractSkillEntries(set[10]);
              return (
                <article
                  key={set[0]}
                  className={`panel-backlit overflow-hidden transition-colors ${
                    isOpen ? 'border-[var(--accent)] md:col-span-2' : 'hover:border-[var(--border-strong)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : set[0])}
                    className="w-full p-3.5 flex items-start justify-between gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13px] sm:text-sm font-semibold text-[var(--text)]">
                          {set[1]}
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[var(--surface-well)] border border-[var(--border)] text-[var(--text-muted)] rounded-[2px]">
                          {set[3]}
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[var(--surface-alt)] text-[var(--text)] rounded-[2px]">
                          {set[4] === 'B' ? 'BM' : set[4] === 'G' ? 'GN' : 'ALL'}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] tabnum text-[var(--text-muted)]">
                        DEF {set[7]} · SLOTS {set[9]} · RES {set[8]}
                      </div>
                      {skills.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {skills.slice(0, 4).map((sk, i) => (
                            <span
                              key={i}
                              className="text-[10px] px-1.5 py-0.5 bg-[var(--surface-well)] border border-[var(--border)] rounded-[2px] text-[var(--text)]"
                            >
                              {sk.raw}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-[var(--text-muted)] shrink-0 mt-0.5">
                      {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden border-t border-[var(--border)] bg-[var(--surface-well)]/60"
                      >
                        <div className="p-3.5 space-y-3">
                          <div className="flex flex-wrap gap-1.5">
                            {skills.map((sk, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => onInspect({ kind: 'skill', name: sk.name })}
                                  className="text-[11px] font-mono px-2 py-1 panel-backlit hover:border-[var(--accent)] hover:text-[var(--accent)]"
                                >
                                  {sk.raw}
                                </button>
                            ))}
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                            {set[12].map((piece, idx) => {
                              const ep = buildArmorPiece(set, idx);
                              const slots = countSlotsFromStr(piece[4]);
                              return (
                                <div key={idx} className="panel-backlit p-3 space-y-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <ArmorPartIcon
                                        part={piece[0] as ArmorPart}
                                        size={16}
                                        className="text-[var(--accent)] shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold text-[var(--text)] truncate">
                                          {piece[1]}
                                        </div>
                                        <div className="font-mono text-[10px] tabnum text-[var(--text-muted)]">
                                          {piece[0]} · Def {piece[2]} · {piece[3]}
                                        </div>
                                      </div>
                                    </div>
                                    <SlotGlyph count={slots} size={10} />
                                  </div>

                                  {piece[5] && (
                                    <div className="text-[11px] text-[var(--text)]">{piece[5]}</div>
                                  )}

                                  {piece[7] && piece[7].length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {piece[7].map((mat, j) => (
                                        <button
                                          key={j}
                                          type="button"
                                          onClick={() => onInspect({ kind: 'material', name: mat })}
                                          className="text-[10px] px-1.5 py-0.5 bg-[var(--surface-well)] border border-[var(--border)] rounded-[2px] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                                        >
                                          {mat}
                                        </button>
                                      ))}
                                    </div>
                                  )}

                                  <div className="flex items-center gap-1.5 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => onEquipArmorPiece(set, idx)}
                                      className="keycap-accent h-7 px-2.5 text-[11px] inline-flex items-center gap-1"
                                    >
                                      <Plus size={12} /> {L('Pasang', 'Equip')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onPinItem({
                                          uid: `arm-${set[0]}-${piece[0]}`,
                                          type: 'armor',
                                          title: piece[1],
                                          sub: `${set[1]} · ${piece[0]}`,
                                          mats: ep?.mats || piece[7] || [],
                                        })
                                      }
                                      className="keycap-btn h-7 px-2.5 text-[11px] inline-flex items-center gap-1"
                                    >
                                      <Bookmark size={11} /> Pin
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
          {filtered.length > limit && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setLimit((l) => l + 48)}
                className="keycap-btn h-9 px-5 text-xs font-medium"
              >
                {L(`Muat lebih banyak (${filtered.length - limit} lagi)`, `Load more (${filtered.length - limit} remaining)`)}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
