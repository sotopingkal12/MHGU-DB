import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Shield, Sparkles, Swords, X } from 'lucide-react';
import {
  loadArmor,
  loadDecos,
  loadItems,
  loadMonsters,
  loadSkills,
  WEAPON_REGISTRY,
} from '../data/dbLoader';
import type {
  ArmorSetTuple,
  DecoTuple,
  InspectorTarget,
  ItemTuple,
  LangId,
  MonsterRecord,
  SkillRecord,
  ViewId,
  WeaponClassKey,
} from '../types/mhgu';
import { MonsterIcon, WeaponIcon } from './Icons';

interface CommandPaletteProps {
  open: boolean;
  lang: LangId;
  onClose: () => void;
  onNavigate: (view: ViewId, opts?: { weaponClass?: WeaponClassKey; monsterId?: string }) => void;
  onInspect: (target: InspectorTarget) => void;
}

interface SearchResult {
  id: string;
  group: string;
  title: string;
  sub: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  lang,
  onClose,
  onNavigate,
  onInspect,
}) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [idx, setIdx] = useState(0);

  const [armorDb, setArmorDb] = useState<ArmorSetTuple[]>([]);
  const [monDb, setMonDb] = useState<MonsterRecord[]>([]);
  const [skillDb, setSkillDb] = useState<SkillRecord[]>([]);
  const [decoDb, setDecoDb] = useState<DecoTuple[]>([]);
  const [itemDb, setItemDb] = useState<ItemTuple[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setIdx(0);
    setTimeout(() => inputRef.current?.focus(), 40);
    // Warm core search indexes lazily when palette opens
    Promise.all([
      loadArmor().then(setArmorDb).catch(() => undefined),
      loadMonsters().then(setMonDb).catch(() => undefined),
      loadSkills().then(setSkillDb).catch(() => undefined),
      loadDecos().then(setDecoDb).catch(() => undefined),
      loadItems().then(setItemDb).catch(() => undefined),
    ]);
  }, [open]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];

    if (!q) {
      for (const wm of WEAPON_REGISTRY.slice(0, 6)) {
        list.push({
          id: `nav-w-${wm.key}`,
          group: L('Senjata', 'Weapons'),
          title: wm.nameEn,
          sub: `${wm.short} · ${wm.cls === 'B' ? 'Blademaster' : 'Gunner'}`,
          icon: <WeaponIcon type={wm.key} size={15} />,
          run: () => {
            onNavigate('weapons', { weaponClass: wm.key });
            onClose();
          },
        });
      }
      return list;
    }

    for (const wm of WEAPON_REGISTRY) {
      if (wm.nameEn.toLowerCase().includes(q) || wm.short.toLowerCase().includes(q)) {
        list.push({
          id: `nav-w-${wm.key}`,
          group: L('Kelas Senjata', 'Weapon Class'),
          title: wm.nameEn,
          sub: `${wm.short} · ${wm.cls === 'B' ? 'Blademaster' : 'Gunner'}`,
          icon: <WeaponIcon type={wm.key} size={15} />,
          run: () => {
            onNavigate('weapons', { weaponClass: wm.key });
            onClose();
          },
        });
      }
    }

    let cMon = 0;
    for (const m of monDb) {
      if (cMon >= 5) break;
      if (m.name.toLowerCase().includes(q)) {
        cMon++;
        list.push({
          id: `m-${m.id}`,
          group: 'Monster',
          title: m.name,
          sub: m.lg ? L('Monster Besar', 'Large Monster') : L('Monster Kecil', 'Small Monster'),
          icon: <MonsterIcon size={15} />,
          run: () => {
            onNavigate('monsters', { monsterId: m.id });
            onClose();
          },
        });
      }
    }

    let cSkill = 0;
    for (const s of skillDb) {
      if (cSkill >= 5) break;
      if (s.n.toLowerCase().includes(q) || s.l.some((lv) => lv[1].toLowerCase().includes(q))) {
        cSkill++;
        list.push({
          id: `sk-${s.n}`,
          group: 'Skill',
          title: s.n,
          sub: s.l.map((lv) => lv[1]).slice(0, 2).join(', '),
          icon: <Sparkles size={14} />,
          run: () => {
            onInspect({ kind: 'skill', name: s.n });
            onClose();
          },
        });
      }
    }

    let cArmor = 0;
    for (const a of armorDb) {
      if (cArmor >= 6) break;
      if (a[1].toLowerCase().includes(q) || a[10].toLowerCase().includes(q)) {
        cArmor++;
        list.push({
          id: `ar-${a[0]}`,
          group: 'Armor',
          title: a[1],
          sub: `${a[3]} · ${a[4] === 'B' ? 'BM' : a[4] === 'G' ? 'GN' : 'All'} · Def ${a[7]}`,
          icon: <Shield size={14} />,
          run: () => {
            onInspect({ kind: 'armor', id: a[0] });
            onClose();
          },
        });
      }
    }

    let cDeco = 0;
    for (const d of decoDb) {
      if (cDeco >= 5) break;
      if (d[1].toLowerCase().includes(q) || d[3].toLowerCase().includes(q)) {
        cDeco++;
        list.push({
          id: `dc-${d[0]}`,
          group: 'Jewel',
          title: d[1],
          sub: `${d[3]} +${d[4]} (${d[2]} slot)`,
          icon: <Swords size={14} />,
          run: () => {
            onInspect({ kind: 'deco', id: d[0] });
            onClose();
          },
        });
      }
    }

    let cItem = 0;
    for (const it of itemDb) {
      if (cItem >= 6) break;
      if (it[1].toLowerCase().includes(q)) {
        cItem++;
        list.push({
          id: `it-${it[0]}`,
          group: L('Material', 'Item'),
          title: it[1],
          sub: it[4] > 0 ? `Max drop ${it[4]}%` : `${it[3]}z`,
          icon: <Search size={13} />,
          run: () => {
            onInspect({ kind: 'material', name: it[1] });
            onClose();
          },
        });
      }
    }

    return list;
  }, [query, monDb, skillDb, armorDb, decoDb, itemDb, lang, onClose, onInspect, onNavigate]);

  useEffect(() => {
    setIdx(0);
  }, [query]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && results[idx]) {
      e.preventDefault();
      results[idx].run();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-3">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50"
          />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[600px] panel-elevated overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label={L('Pencarian global', 'Global command palette')}
          >
            <div className="platinum-titlebar h-[26px] px-2 flex items-center justify-between select-none">
              <button
                type="button"
                onClick={onClose}
                className="platinum-box"
                aria-label={L('Tutup pencarian', 'Close search')}
              >
                <X size={10} strokeWidth={2.5} />
              </button>
              <span className="px-2 bg-[var(--surface)] text-[11px] font-bold text-[var(--text)]">
                {L('Cari Database — MHGU Desk', 'Find — MHGU Desk')}
              </span>
              <span className="w-[14px]" />
            </div>
            <div className="flex items-center gap-2.5 px-3 py-2.5 border-b border-[var(--border-strong)] bg-[var(--surface)]">
              <div className="flex-1 flex items-center gap-2 panel-well px-2.5 h-9">
                <Search size={14} className="text-[var(--text-muted)] shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={L(
                    'Cari armor, monster, skill, jewel, material, atau senjata…',
                    'Search armor, monsters, skills, jewels, items, or weapons…',
                  )}
                  className="flex-1 bg-transparent text-xs outline-none placeholder:text-[var(--text-muted)]"
                />
              </div>
              <button
                type="button"
                onClick={onClose}
                className="keycap-btn h-9 px-3 text-xs shrink-0"
              >
                {L('Tutup', 'Close')}
              </button>
            </div>

            <div className="max-h-[58vh] overflow-y-auto desk-scroll divide-y divide-[var(--border)]">
              {results.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                  {L('Tidak ada hasil cocok.', 'No matching entries.')}
                </div>
              ) : (
                results.map((r, i) => (
                  <button
                    key={r.id}
                    type="button"
                    onMouseEnter={() => setIdx(i)}
                    onClick={r.run}
                    className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                      i === idx ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-alt)]/50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 panel-well flex items-center justify-center shrink-0 ${
                          i === idx ? 'text-[var(--accent)] border-[var(--accent)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {r.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[var(--text)] truncate">{r.title}</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">{r.sub}</div>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] shrink-0">
                      {r.group}
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
