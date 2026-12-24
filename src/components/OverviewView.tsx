import React from 'react';
import { ArrowRight, Bookmark, BookOpen, Shield, SlidersHorizontal } from 'lucide-react';
import { WEAPON_REGISTRY } from '../data/dbLoader';
import type { BuildComputation } from '../lib/mhguMath';
import type {
  BuildState,
  InfoTabId,
  LangId,
  ViewId,
  WeaponClassKey,
  WishlistItem,
} from '../types/mhgu';
import { CentrifugeSlotGauge } from './CentrifugeVisuals';
import { MonsterIcon, WeaponIcon } from './Icons';

interface OverviewViewProps {
  lang: LangId;
  activeBuild: BuildState;
  buildComp: BuildComputation;
  wishlist: WishlistItem[];
  matDoneCount: number;
  totalUniqueMats: number;
  onNavigate: (view: ViewId, opts?: { weaponClass?: WeaponClassKey; infoTab?: InfoTabId }) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  lang,
  activeBuild,
  buildComp,
  wishlist,
  matDoneCount,
  totalUniqueMats,
  onNavigate,
}) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);
  const progressPct = totalUniqueMats > 0 ? Math.round((matDoneCount / totalUniqueMats) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Top Symmetrical Dual-Console Deck: Build Snapshot + Farming Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 panel-backlit p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {L('Konfigurasi Aktif', 'Active Loadout')} · {activeBuild.cls === 'B' ? 'BLADEMASTER' : 'GUNNER'}
              </div>
              <h2 className="mt-1 text-lg sm:text-xl font-semibold tracking-tight text-[var(--text)]">
                {activeBuild.weapon ? activeBuild.weapon.name : L('Belum ada senjata terpasang', 'No weapon equipped')}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {L(
                  `${buildComp.activeSkills.length} skill aktif · Ketajaman ${buildComp.sharpnessName}`,
                  `${buildComp.activeSkills.length} active skills · Sharpness ${buildComp.sharpnessName}`,
                )}
              </p>
            </div>
            <CentrifugeSlotGauge
              used={buildComp.usedSlots}
              total={buildComp.totalSlots}
              size={84}
              label="SLOTS"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="panel-well px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                EFR
              </div>
              <div className="mt-0.5 font-mono text-xl font-semibold tabnum text-[var(--text)]">
                {buildComp.efr}
              </div>
            </div>
            <div className="panel-well px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                DEF
              </div>
              <div className="mt-0.5 font-mono text-xl font-semibold tabnum text-[var(--text)]">
                {buildComp.totalDef}
              </div>
            </div>
            <div className="panel-well px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                AFF
              </div>
              <div className="mt-0.5 font-mono text-xl font-semibold tabnum text-[var(--text)]">
                {buildComp.effectiveAffinity > 0 ? `+${buildComp.effectiveAffinity}%` : `${buildComp.effectiveAffinity}%`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border)]">
            <div className="flex flex-wrap gap-1.5 min-w-0">
              {buildComp.activeSkills.slice(0, 4).map((sk) => (
                <span
                  key={sk.tree}
                  className="font-mono text-[11px] px-2 py-0.5 rounded-[2px] bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--text)]"
                >
                  {sk.active?.[1] || sk.tree}
                </span>
              ))}
              {buildComp.activeSkills.length === 0 && (
                <span className="text-xs text-[var(--text-muted)]">
                  {L('Buka Build Simulator untuk merakit set & jewel.', 'Open Build Simulator to assemble armor & jewels.')}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('build')}
              className="keycap-accent h-8 px-3 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <SlidersHorizontal size={13} />
              {L('Buka Simulator', 'Open Simulator')}
            </button>
          </div>
        </section>

        <section className="lg:col-span-5 panel-backlit p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {L('Progres Farming', 'Farming Progress')}
              </span>
              <span className="font-mono text-xs font-semibold tabnum text-[var(--accent)]">
                {progressPct}%
              </span>
            </div>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[var(--text)]">
              {wishlist.length} {L('target tersimpan', 'pinned targets')}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {L(
                `${matDoneCount} dari ${totalUniqueMats} bahan unik sudah dicentang.`,
                `${matDoneCount} of ${totalUniqueMats} unique materials checked off.`,
              )}
            </p>
            <div className="mt-3 h-3 w-full panel-well overflow-hidden p-[1px]">
              <div
                className="h-full platinum-progress-fill transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => onNavigate('pin')}
              className="keycap-btn h-9 px-3 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Bookmark size={14} /> {L('Lihat Pin', 'View Pins')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('armor')}
              className="keycap-btn h-9 px-3 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Shield size={14} /> {L('Katalog Armor', 'Armor Sets')}
            </button>
          </div>
        </section>
      </div>

      {/* 14-Class Retro Hardware Weapon Matrix */}
      <section className="panel-backlit p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-[var(--text)]">
              {L('14 Kelas Senjata', '14 Weapon Classes')}
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              {L(
                'Pilih kelas untuk membuka selector XMB, pohon evolusi, dan grafik perbandingan.',
                'Select a class to open the XMB bar, evolution tree, and comparison chart.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('weapons', { weaponClass: 'gs' })}
            className="text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1 hover:underline shrink-0"
          >
            {L('Semua', 'Browse')} <ArrowRight size={13} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {WEAPON_REGISTRY.map((wm) => (
            <button
              key={wm.key}
              type="button"
              onClick={() => onNavigate('weapons', { weaponClass: wm.key })}
              className="group panel-well hover:border-[var(--accent)] hover:bg-[var(--surface-alt)] px-2.5 py-3 flex flex-col items-center justify-center gap-1.5 transition-colors text-center"
            >
              <span className="text-[var(--text)] group-hover:text-[var(--accent)] transition-colors">
                <WeaponIcon type={wm.key} size={22} />
              </span>
              <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--text)]">
                {wm.short}
              </span>
              <span className="text-[10px] text-[var(--text-muted)] truncate w-full">
                {wm.cls === 'B' ? 'Blademaster' : 'Gunner'}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Module Directory */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('monsters')}
          className="panel-backlit p-4 text-left hover:border-[var(--accent)] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 panel-well flex items-center justify-center text-[var(--accent)]">
              <MonsterIcon size={18} />
            </span>
            <span className="font-mono text-[11px] tabnum text-[var(--text-muted)]">130</span>
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--text)]">
              {L('Hunter Notes & Heatmap', 'Hunter Notes & Heatmap')}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {L('Peta hitzone fisik/elemen, titik pecah, status & habitat.', 'Physical/element hitzone heatmap, breaks, statuses & maps.')}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('info', { infoTab: 'items' })}
          className="panel-backlit p-4 text-left hover:border-[var(--accent)] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 panel-well flex items-center justify-center text-[var(--accent)]">
              <Shield size={16} />
            </span>
            <span className="font-mono text-[11px] tabnum text-[var(--text-muted)]">2,906</span>
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--text)]">
              {L('Database Bahan, Skill & Jewel', 'Items, Skills & Jewels')}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {L('Cek drop rate tertinggi, 205 skill, dan resep 242 jewel.', 'Check best drop rates, 205 skills, and 242 jewel recipes.')}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('info', { infoTab: 'guides' })}
          className="panel-backlit p-4 text-left hover:border-[var(--accent)] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 panel-well flex items-center justify-center text-[var(--accent)]">
              <BookOpen size={16} />
            </span>
            <span className="font-mono text-[11px] tabnum text-[var(--text-muted)]">5 BAB</span>
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--text)]">
              {L('Panduan & Ujian Hunter', 'Hunter Guides & Exam')}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {L('Materi True Raw, Sharpness, dan kuis interaktif.', 'True Raw, Sharpness lessons, and interactive quiz.')}
            </p>
          </div>
        </button>
      </section>
    </div>
  );
};
