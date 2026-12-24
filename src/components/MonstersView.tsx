import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { loadMonsters } from '../data/dbLoader';
import type { LangId, MonsterRecord } from '../types/mhgu';
import { CentrifugeEmptyState } from './CentrifugeVisuals';
import { ElementBadgeIcon } from './Icons';

interface MonstersViewProps {
  lang: LangId;
  initialMonsterId?: string | null;
}

function heatBg(val: number, kind: 'phys' | 'el'): string {
  if (kind === 'phys') {
    if (val >= 60) return 'var(--heat-5)';
    if (val >= 45) return 'var(--heat-4)';
    if (val >= 30) return 'var(--heat-3)';
    if (val >= 20) return 'var(--heat-2)';
    return 'var(--heat-1)';
  }
  if (val >= 25) return 'var(--heat-5)';
  if (val >= 20) return 'var(--heat-4)';
  if (val >= 15) return 'var(--heat-3)';
  if (val >= 10) return 'var(--heat-2)';
  return 'transparent';
}

function heatText(val: number, kind: 'phys' | 'el'): string {
  const high = kind === 'phys' ? val >= 45 : val >= 20;
  return high ? '#ffffff' : 'var(--text)';
}

export const MonstersView: React.FC<MonstersViewProps> = ({ lang, initialMonsterId }) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);

  const [monsters, setMonsters] = useState<MonsterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sizeFilter, setSizeFilter] = useState<'ALL' | 'LG' | 'SM'>('LG');
  const [selectedId, setSelectedId] = useState<string | null>(initialMonsterId || null);
  const [stateIdx, setStateIdx] = useState(0);

  useEffect(() => {
    let alive = true;
    loadMonsters()
      .then((data) => {
        if (!alive) return;
        setMonsters(data);
        if (initialMonsterId) {
          setSelectedId(initialMonsterId);
        } else {
          const rath = data.find((m) => m.name === 'Rathalos') || data.find((m) => m.lg === 1);
          if (rath) setSelectedId(rath.id);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [initialMonsterId]);

  useEffect(() => {
    setStateIdx(0);
  }, [selectedId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return monsters.filter((m) => {
      if (sizeFilter === 'LG' && m.lg !== 1) return false;
      if (sizeFilter === 'SM' && m.lg !== 0) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q);
    });
  }, [monsters, query, sizeFilter]);

  const selected = useMemo(
    () => monsters.find((m) => m.id === selectedId) || null,
    [monsters, selectedId],
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left Monster Roster */}
      <aside className="lg:col-span-4 panel-backlit p-3 space-y-2.5 lg:sticky lg:top-[74px]">
        <div className="flex items-center gap-2 panel-well px-2.5 h-9">
          <Search size={14} className="text-[var(--text-muted)] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={L('Cari monster…', 'Search monster…')}
            className="flex-1 bg-transparent text-xs outline-none"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={13} className="text-[var(--text-muted)]" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 panel-well p-0.5 gap-0.5">
          {([
            ['LG', L('Besar', 'Large')],
            ['SM', L('Kecil', 'Small')],
            ['ALL', L('Semua', 'All')],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSizeFilter(key)}
              className={`h-7 text-[11px] font-medium rounded-[2px] ${
                sizeFilter === key
                  ? 'bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="max-h-[260px] lg:max-h-[calc(100vh-220px)] overflow-y-auto desk-scroll divide-y divide-[var(--border)] border border-[var(--border)] rounded-[2px] bg-[var(--surface-well)]/40">
          {loading ? (
            <div className="p-4 text-xs text-[var(--text-muted)]">{L('Memuat…', 'Loading…')}</div>
          ) : (
            filtered.map((m) => {
              const active = m.id === selectedId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={`w-full px-3 py-2 flex items-center justify-between text-left text-xs transition-colors ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                      : 'hover:bg-[var(--surface-alt)] text-[var(--text)]'
                  }`}
                >
                  <span className="truncate">{m.name}</span>
                  <span
                    className={`font-mono text-[9px] uppercase ${
                      active ? 'text-[var(--accent-ink)]/85' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {m.lg ? 'LG' : 'SM'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Hunter's Notes Detail + Heatmap */}
      <section className="lg:col-span-8 space-y-4">
        {!selected ? (
          <CentrifugeEmptyState
            title={L('Pilih monster dari daftar', 'Select a monster')}
            description={L('Lihat peta kelemahan hitzone, titik pecah, status abnormal, dan habitat.', 'View hitzone heatmap, breaks, abnormal statuses, and habitats.')}
          />
        ) : (
          <>
            <div className="panel-backlit p-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  {selected.lg ? L('Hunter Notes · Besar', 'Hunter Notes · Large') : L('Hunter Notes · Kecil', 'Hunter Notes · Small')}
                </div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-[var(--text)]">
                  {selected.name}
                </h2>
              </div>
              {selected.cr && (
                <div className="flex flex-wrap gap-2 font-mono text-[11px] tabnum">
                  <span className="panel-well px-2.5 py-1">Base {selected.cr[0]}</span>
                  <span className="panel-well px-2.5 py-1">Mini {selected.cr[1]}</span>
                  <span className="panel-well px-2.5 py-1">Gold {selected.cr[3]}</span>
                </div>
              )}
            </div>

            {/* Interactive Hitzone Heatmap */}
            {selected.hd.length > 0 && (
              <div className="panel-backlit p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text)]">
                      {L('Peta Kelemahan Hitzone (Heatmap)', 'Hitzone Weakness Heatmap')}
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {L('Fisik ≥ 45 memicu Weakness Exploit. Elemen ≥ 20 sangat efektif.', 'Physical ≥ 45 triggers Weakness Exploit. Element ≥ 20 is prime weakness.')}
                    </p>
                  </div>
                  {selected.hd.length > 1 && (
                    <div className="flex panel-well p-0.5 gap-0.5">
                      {selected.hd.map((st, i) => (
                        <button
                          key={st.s}
                          type="button"
                          onClick={() => setStateIdx(i)}
                          className={`h-7 px-2.5 font-mono text-[11px] rounded-[2px] ${
                            i === stateIdx
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          State {st.s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto desk-scroll border border-[var(--border)] rounded-[2px]">
                  <table className="w-full min-w-[560px] text-xs font-mono tabnum border-collapse">
                    <thead className="bg-[var(--surface-alt)] border-b border-[var(--border-strong)]">
                      <tr>
                        <th className="py-2 px-2.5 text-left font-sans font-semibold text-[var(--text)]">
                          {L('Bagian Tubuh', 'Part')}
                        </th>
                        <th className="py-2 px-1.5 text-center">CUT</th>
                        <th className="py-2 px-1.5 text-center">IMP</th>
                        <th className="py-2 px-1.5 text-center">SHT</th>
                        <th className="py-2 px-1.5 text-center"><span className="inline-flex justify-center"><ElementBadgeIcon element="fire" size={14} /></span></th>
                        <th className="py-2 px-1.5 text-center"><span className="inline-flex justify-center"><ElementBadgeIcon element="water" size={14} /></span></th>
                        <th className="py-2 px-1.5 text-center"><span className="inline-flex justify-center"><ElementBadgeIcon element="thunder" size={14} /></span></th>
                        <th className="py-2 px-1.5 text-center"><span className="inline-flex justify-center"><ElementBadgeIcon element="ice" size={14} /></span></th>
                        <th className="py-2 px-1.5 text-center"><span className="inline-flex justify-center"><ElementBadgeIcon element="dragon" size={14} /></span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {(selected.hd[stateIdx]?.p || selected.hd[0].p).map((row, rIdx) => (
                        <tr key={rIdx}>
                          <td className="py-2 px-2.5 font-sans font-medium text-[var(--text)] bg-[var(--surface)]">
                            {row[0]}
                          </td>
                          {[1, 2, 3].map((ci) => (
                            <td
                              key={ci}
                              className="py-2 px-1.5 text-center font-semibold border-l border-[var(--border)]/60"
                              style={{ background: heatBg(row[ci] as number, 'phys'), color: heatText(row[ci] as number, 'phys') }}
                            >
                              {row[ci]}
                            </td>
                          ))}
                          {[4, 5, 6, 7, 8].map((ci) => (
                            <td
                              key={ci}
                              className="py-2 px-1.5 text-center font-medium border-l border-[var(--border)]/60"
                              style={{ background: heatBg(row[ci] as number, 'el'), color: heatText(row[ci] as number, 'el') }}
                            >
                              {row[ci]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Heat Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-[var(--text-muted)]">
                  <span>{L('Skala:', 'Scale:')}</span>
                  <span className="inline-flex items-center gap-1"><i className="w-3 h-3 inline-block rounded-[1px]" style={{ background: 'var(--heat-1)' }} /> &lt;20</span>
                  <span className="inline-flex items-center gap-1"><i className="w-3 h-3 inline-block rounded-[1px]" style={{ background: 'var(--heat-3)' }} /> 30–44</span>
                  <span className="inline-flex items-center gap-1"><i className="w-3 h-3 inline-block rounded-[1px]" style={{ background: 'var(--heat-4)' }} /> 45–59 (WEX)</span>
                  <span className="inline-flex items-center gap-1"><i className="w-3 h-3 inline-block rounded-[1px]" style={{ background: 'var(--heat-5)' }} /> 60+</span>
                </div>
              </div>
            )}

            {/* Breaks + Abnormal Statuses */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selected.bp.length > 0 && (
                <div className="panel-backlit p-4 space-y-2.5">
                  <h3 className="text-sm font-semibold">{L('Stagger, Break & Extract', 'Stagger, Break & Extract')}</h3>
                  <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[2px]">
                    {selected.bp.map((bp, i) => (
                      <div key={i} className="px-2.5 py-2 flex items-center justify-between text-xs gap-2">
                        <span className="font-medium">{bp[0]}</span>
                        <span className="font-mono text-[11px] tabnum text-[var(--text-muted)]">
                          Stg {bp[1] ?? '—'} · Brk {bp[2] ?? '—'} · {bp[3] || '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selected.ab.length > 0 && (
                <div className="panel-backlit p-4 space-y-2.5">
                  <h3 className="text-sm font-semibold">{L('Resistensi Status', 'Abnormal Statuses')}</h3>
                  <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[2px]">
                    {selected.ab.map((ab, i) => (
                      <div key={i} className="px-2.5 py-2 flex items-center justify-between text-xs gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <ElementBadgeIcon element={ab[0]} size={13} />
                          {ab[0]}
                        </span>
                        <span className="font-mono text-[10px] tabnum text-[var(--text-muted)]">
                          Init {ab[1]} · +{ab[2]} · Max {ab[3]} · {ab[5]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Habitats */}
            {selected.hb.length > 0 && (
              <div className="panel-backlit p-4 space-y-2.5">
                <h3 className="text-sm font-semibold">{L('Habitat & Pergerakan Area', 'Habitats & Area Timing')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {selected.hb.map(([mapName, areas], i) => (
                    <div key={i} className="panel-well p-2.5 space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--text)]">{mapName}</div>
                      <div className="flex flex-wrap gap-1">
                        {areas.map(([area], j) => (
                          <span
                            key={j}
                            className="font-mono text-[10px] px-1.5 py-0.5 bg-[var(--surface)] border border-[var(--border)] rounded-[2px]"
                          >
                            Area {area}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
