import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Trash2, Upload } from 'lucide-react';
import { aggregateWishlistMats } from '../lib/mhguMath';
import type { InspectorTarget, LangId, WishlistItem } from '../types/mhgu';
import { CentrifugeEmptyState } from './CentrifugeVisuals';

interface WishlistViewProps {
  wishlist: WishlistItem[];
  matDone: Record<string, boolean>;
  lang: LangId;
  onToggleMatDone: (name: string) => void;
  onRemoveItem: (uid: string) => void;
  onClearAll: () => void;
  onInspect: (t: InspectorTarget) => void;
  onExportBackup: () => string;
  onImportBackup: (raw: string) => boolean;
  onToast: (text: string) => void;
}

export const WishlistView: React.FC<WishlistViewProps> = ({
  wishlist,
  matDone,
  lang,
  onToggleMatDone,
  onRemoveItem,
  onClearAll,
  onInspect,
  onExportBackup,
  onImportBackup,
  onToast,
}) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);
  const [backupOpen, setBackupOpen] = useState(false);
  const [importText, setImportText] = useState('');

  const aggregated = useMemo(() => aggregateWishlistMats(wishlist), [wishlist]);
  const doneCount = useMemo(
    () => aggregated.filter((m) => !!matDone[m.name]).length,
    [aggregated, matDone],
  );
  const pct = aggregated.length ? Math.round((doneCount / aggregated.length) * 100) : 0;

  const copyPlan = async () => {
    const lines = [
      'MHGU Desk — Farming Plan',
      ...wishlist.map((w) => `- ${w.title} (${w.sub})`),
      '',
      'Materials:',
      ...aggregated.map((m) => `[${matDone[m.name] ? 'x' : ' '}] ${m.name} x${m.qty}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onToast(L('Rencana farming disalin.', 'Farming plan copied.'));
    } catch {
      onToast(L('Gagal menyalin ke clipboard.', 'Could not copy to clipboard.'));
    }
  };

  const downloadBackup = () => {
    const raw = onExportBackup();
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mhgu-desk-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(L('Backup JSON diunduh.', 'Backup JSON downloaded.'));
  };

  return (
    <div className="space-y-4">
      <div className="panel-backlit p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
            {L('Daftar Farming', 'Farming Checklist')}
          </div>
          <h2 className="mt-0.5 text-lg font-semibold">
            {wishlist.length} {L('target', 'targets')} · {doneCount}/{aggregated.length}{' '}
            {L('bahan selesai', 'mats done')} ({pct}%)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={copyPlan} className="keycap-btn h-8 px-2.5 text-xs inline-flex items-center gap-1">
            <Copy size={12} /> {L('Salin', 'Copy')}
          </button>
          <button
            type="button"
            onClick={() => setBackupOpen((v) => !v)}
            className="keycap-btn h-8 px-2.5 text-xs inline-flex items-center gap-1"
          >
            <Download size={12} /> Backup
          </button>
          {wishlist.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="keycap-btn h-8 px-2.5 text-xs inline-flex items-center gap-1 text-[var(--bad)]"
            >
              <Trash2 size={12} /> {L('Bersihkan', 'Clear')}
            </button>
          )}
        </div>
      </div>

      {backupOpen && (
        <div className="panel-backlit p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">{L('Backup & Pulihkan Data JSON', 'Backup & Restore JSON')}</span>
            <button type="button" onClick={downloadBackup} className="keycap-accent h-8 px-3 text-xs inline-flex items-center gap-1.5">
              <Download size={12} /> {L('Unduh JSON', 'Download JSON')}
            </button>
          </div>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={4}
            placeholder={L('Tempel isi file backup JSON di sini untuk memulihkan…', 'Paste backup JSON here to restore…')}
            className="w-full panel-well p-2.5 font-mono text-[11px] outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const ok = onImportBackup(importText);
              if (ok) {
                setImportText('');
                setBackupOpen(false);
              }
            }}
            className="keycap-btn h-8 px-3 text-xs inline-flex items-center gap-1.5"
          >
            <Upload size={12} /> {L('Pulihkan Data', 'Restore Data')}
          </button>
        </div>
      )}

      {wishlist.length === 0 ? (
        <CentrifugeEmptyState
          title={L('Belum ada target yang di-pin', 'No pinned targets yet')}
          description={L(
            'Tekan tombol Pin pada senjata, armor, jewel, atau build untuk merangkum kebutuhan bahan otomatis.',
            'Press Pin on any weapon, armor piece, jewel, or build to aggregate required materials automatically.',
          )}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Pinned Targets */}
          <section className="lg:col-span-5 panel-backlit p-4 space-y-2.5">
            <h3 className="text-sm font-semibold">{L('Target Tersimpan', 'Pinned Targets')}</h3>
            <div className="space-y-1.5">
              {wishlist.map((item) => (
                <div key={item.uid} className="panel-well px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.title}</div>
                    <div className="font-mono text-[10px] text-[var(--text-muted)] truncate">{item.sub}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.uid)}
                    className="keycap-btn h-7 w-7 flex items-center justify-center shrink-0"
                    aria-label="Remove pin"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Aggregated Material Checklist */}
          <section className="lg:col-span-7 panel-backlit p-4 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{L('Rekap Kebutuhan Bahan', 'Material Totals')}</h3>
                <span className="font-mono text-xs tabnum text-[var(--accent)] font-semibold">{pct}%</span>
              </div>
              <div className="h-3 panel-well overflow-hidden p-[1px]">
                <div className="h-full platinum-progress-fill transition-all duration-300" style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[2px]">
              {aggregated.map((m) => {
                const done = !!matDone[m.name];
                return (
                  <div key={m.name} className="px-3 py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleMatDone(m.name)}
                        aria-label={`Mark ${m.name} done`}
                        className={`w-5 h-5 rounded-[2px] border flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-[var(--ok)] border-[var(--ok)] text-white'
                            : 'bg-[var(--surface-well)] border-[var(--border-strong)]'
                        }`}
                      >
                        {done && <Check size={12} strokeWidth={2.5} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspect({ kind: 'material', name: m.name })}
                        className={`text-xs text-left truncate hover:text-[var(--accent)] ${
                          done ? 'line-through text-[var(--text-muted)]' : 'font-medium text-[var(--text)]'
                        }`}
                      >
                        {m.name}
                      </button>
                    </div>
                    <span className="font-mono text-xs font-semibold tabnum shrink-0">x{m.qty}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
