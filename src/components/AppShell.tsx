import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bookmark,
  BookOpen,
  Compass,
  Menu,
  Search,
  Shield,
  SlidersHorizontal,
  Swords,
  X,
} from 'lucide-react';
import type { LangId, ThemeId, ViewId } from '../types/mhgu';
import { CentrifugeBrandMark } from './CentrifugeVisuals';
import { MonsterIcon } from './Icons';

interface AppShellProps {
  view: ViewId;
  onNavigate: (view: ViewId) => void;
  theme: ThemeId;
  onCycleTheme: () => void;
  lang: LangId;
  onToggleLang: () => void;
  wishlistCount: number;
  onOpenCommand: () => void;
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  inspectorContent: React.ReactNode;
  children: React.ReactNode;
}

const THEME_LABEL: Record<ThemeId, string> = {
  station: 'PLATINUM',
  ibm: 'GRAPHITE',
  crt: 'NIGHT',
};

const NAV_ITEMS: Array<{
  id: ViewId;
  labelId: string;
  labelEn: string;
  winId: string;
  winEn: string;
  icon: (active: boolean) => React.ReactNode;
  mobilePrimary?: boolean;
}> = [
  {
    id: 'hub',
    labelId: 'Hub',
    labelEn: 'Hub',
    winId: 'MHGU Desk — Ringkasan',
    winEn: 'MHGU Desk — Overview',
    icon: () => <Compass size={16} strokeWidth={1.8} />,
  },
  {
    id: 'weapons',
    labelId: 'Senjata',
    labelEn: 'Weapons',
    winId: 'Katalog Senjata (14 Kelas)',
    winEn: 'Weapon Armory (14 Classes)',
    icon: () => <Swords size={16} strokeWidth={1.8} />,
    mobilePrimary: true,
  },
  {
    id: 'armor',
    labelId: 'Armor',
    labelEn: 'Armor',
    winId: 'Daftar Set Armor (1.196)',
    winEn: 'Armor Sets (1,196)',
    icon: () => <Shield size={16} strokeWidth={1.8} />,
    mobilePrimary: true,
  },
  {
    id: 'monsters',
    labelId: 'Monster',
    labelEn: 'Monsters',
    winId: "Hunter's Notes & Heatmap",
    winEn: "Hunter's Notes & Heatmap",
    icon: () => <MonsterIcon size={16} />,
    mobilePrimary: true,
  },
  {
    id: 'build',
    labelId: 'Build',
    labelEn: 'Build',
    winId: 'Build Simulator',
    winEn: 'Build Simulator',
    icon: () => <SlidersHorizontal size={16} strokeWidth={1.8} />,
    mobilePrimary: true,
  },
  {
    id: 'info',
    labelId: 'Info',
    labelEn: 'Info',
    winId: 'Bahan, Skill, Jewel & Panduan',
    winEn: 'Items, Skills, Jewels & Guides',
    icon: () => <BookOpen size={16} strokeWidth={1.8} />,
  },
  {
    id: 'pin',
    labelId: 'Pin',
    labelEn: 'Pin',
    winId: 'Daftar Farming (Pin)',
    winEn: 'Farming Checklist (Pin)',
    icon: () => <Bookmark size={16} strokeWidth={1.8} />,
    mobilePrimary: true,
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  view,
  onNavigate,
  theme,
  onCycleTheme,
  lang,
  onToggleLang,
  wishlistCount,
  onOpenCommand,
  inspectorOpen,
  onCloseInspector,
  inspectorContent,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const L = (id: string, en: string) => (lang === 'en' ? en : id);

  const activeNav = NAV_ITEMS.find((n) => n.id === view) || NAV_ITEMS[0];

  const handleNav = (id: ViewId) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="desk-grid-bg min-h-screen w-full flex flex-col text-[var(--text)]">
      {/* Classic Mac OS 8 / 9 Platinum Global Menu Bar */}
      <header className="sticky top-0 z-30 h-[40px] sm:h-[34px] px-2.5 sm:px-3 flex items-center justify-between gap-2 bg-[var(--nav-bg)] border-b border-[var(--border-strong)] shadow-[inset_0_-1px_0_var(--bevel-dark),0_1px_0_rgba(0,0,0,0.2)] select-none">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden keycap-btn w-8 h-7 flex items-center justify-center mr-1 shrink-0"
            aria-label={L('Buka menu navigasi', 'Open navigation menu')}
          >
            <Menu size={15} />
          </button>

          <button
            type="button"
            onClick={() => handleNav('hub')}
            className="platinum-menu-item h-[28px] px-2 flex items-center gap-2 rounded-[2px] text-[13px] font-bold tracking-tight shrink-0"
          >
            <CentrifugeBrandMark size={18} />
            <span>MHGU Desk</span>
          </button>

          {/* Desktop Classic Menu Bar Links */}
          <nav className="hidden lg:flex items-center ml-1" aria-label="Menu bar navigation">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`platinum-menu-item h-[26px] px-2.5 text-[12px] font-medium flex items-center gap-1.5 rounded-[1px] ${
                    active ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold' : 'text-[var(--text)]'
                  }`}
                >
                  <span>{L(item.labelId, item.labelEn)}</span>
                  {item.id === 'pin' && wishlistCount > 0 && (
                    <span className="font-mono text-[10px] tabnum px-1 bg-[var(--surface-well)] text-[var(--text)] border border-[var(--border-strong)] leading-tight">
                      {wishlistCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCommand}
            className="platinum-menu-item h-[26px] px-2 flex items-center gap-1.5 text-[12px] font-medium rounded-[1px]"
            aria-label={L('Pencarian global', 'Global search')}
          >
            <Search size={13} />
            <span className="hidden sm:inline">{L('Cari', 'Find')}</span>
            <kbd className="hidden md:inline font-mono text-[10px] px-1 bg-[var(--surface-well)] text-[var(--text)] border border-[var(--border)]">
              ⌘K
            </kbd>
          </button>
          <span className="h-4 w-px bg-[var(--border)]" aria-hidden="true" />
          <button
            type="button"
            onClick={onCycleTheme}
            className="platinum-menu-item h-[26px] px-2 font-mono text-[10px] font-semibold tracking-[0.04em] rounded-[1px]"
            title={L('Ganti tampilan Platinum', 'Switch Platinum appearance')}
          >
            {THEME_LABEL[theme]}
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            className="platinum-menu-item h-[26px] px-1.5 font-mono text-[10px] font-semibold rounded-[1px]"
            title={L('Ganti bahasa', 'Toggle language')}
          >
            {lang.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Desktop / Window Workspace Sitting on Stippled Platinum Wallpaper */}
      <div className="flex-1 min-h-0 flex items-start justify-center gap-3 p-0 sm:p-3 lg:p-4 pb-[70px] lg:pb-5">
        {/* Main Platinum Application Window */}
        <div className="flex-1 min-w-0 max-w-[1280px] platinum-window flex flex-col min-h-[calc(100vh-110px)] sm:min-h-[calc(100vh-66px)]">
          {/* Iconic Horizontal Pinstriped Window Title Bar */}
          <div className="platinum-titlebar h-[28px] px-2 flex items-center justify-between gap-2 select-none shrink-0">
            <button
              type="button"
              onClick={() => handleNav('hub')}
              className="platinum-box"
              title={L('Kembali ke Hub', 'Return to Hub')}
              aria-label={L('Kembali ke Hub', 'Return to Hub')}
            />
            <div className="px-2.5 py-0.5 bg-[var(--surface)] text-[12px] font-bold tracking-tight text-[var(--text)] truncate max-w-[75%]">
              {L(activeNav.winId, activeNav.winEn)}
            </div>
            <button
              type="button"
              onClick={onOpenCommand}
              className="platinum-box"
              title={L('Cari cepat (Ctrl+K)', 'Quick find (Ctrl+K)')}
              aria-label={L('Cari cepat', 'Quick find')}
            >
              <span className="w-[8px] h-[2px] bg-[var(--border-strong)]" />
            </button>
          </div>

          {/* Inside Window: Optional Left Classic Folder Rail + Main Scroll Body */}
          <div className="flex-1 flex min-h-0 min-w-0">
            <aside className="hidden lg:flex flex-col w-[184px] shrink-0 bg-[var(--surface)] border-r border-[var(--border-strong)] p-2 gap-2">
              <div className="panel-well p-1 flex flex-col gap-0.5">
                {NAV_ITEMS.map((item) => {
                  const active = view === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full h-9 px-2.5 flex items-center gap-2.5 text-[12px] rounded-[1px] text-left transition-colors ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                          : 'text-[var(--text)] hover:bg-[var(--accent-soft)]'
                      }`}
                    >
                      <span className="shrink-0">{item.icon(active)}</span>
                      <span className="flex-1 truncate">{L(item.labelId, item.labelEn)}</span>
                      {item.id === 'pin' && wishlistCount > 0 && (
                        <span
                          className={`font-mono text-[10px] tabnum px-1 leading-tight border ${
                            active
                              ? 'bg-[var(--surface-well)] text-[var(--text)] border-[var(--border-strong)]'
                              : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)]'
                          }`}
                        >
                          {wishlistCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-auto space-y-1.5 pt-1">
                <button
                  type="button"
                  onClick={onOpenCommand}
                  className="keycap-btn w-full h-8 px-2 flex items-center justify-center gap-1.5 text-[11px]"
                >
                  <Search size={12} /> {L('Cari Cepat…', 'Find…')}
                </button>
                <div className="text-center font-mono text-[10px] text-[var(--text-muted)]">
                  {THEME_LABEL[theme]} · {lang.toUpperCase()}
                </div>
              </div>
            </aside>

            <main className="flex-1 min-w-0 p-3 sm:p-4 lg:p-5 overflow-x-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={view}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2 }}
                  transition={{ duration: 0.14 }}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
        </div>

        {/* Desktop Floating Platinum Utility Palette (Right Inspector) */}
        <AnimatePresence initial={false}>
          {inspectorOpen && (
            <motion.aside
              key="desktop-inspector"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 328, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="hidden xl:flex flex-col shrink-0 sticky top-[50px] max-h-[calc(100vh-66px)] platinum-window overflow-hidden"
              aria-label={L('Palet inspektor', 'Inspector palette')}
            >
              <div className="w-[328px] flex-1 flex flex-col min-h-0">
                {inspectorContent}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Tablet / Mobile Inspector Dialog */}
      <AnimatePresence>
        {inspectorOpen && (
          <div className="xl:hidden fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseInspector}
              className="absolute inset-0 bg-black/45"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.18 }}
              className="relative w-full sm:w-[420px] max-h-[84vh] platinum-window flex flex-col overflow-hidden"
            >
              {inspectorContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/45"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.18 }}
              className="relative w-[256px] max-w-[82vw] h-full platinum-window flex flex-col"
            >
              <div className="platinum-titlebar h-[32px] px-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="platinum-box"
                  aria-label={L('Tutup menu', 'Close menu')}
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
                <span className="px-2 bg-[var(--surface)] text-[12px] font-bold">MHGU Desk</span>
                <span className="w-[14px]" />
              </div>
              <nav className="flex-1 p-2 flex flex-col gap-1 overflow-y-auto">
                <div className="panel-well p-1 flex flex-col gap-0.5">
                  {NAV_ITEMS.map((item) => {
                    const active = view === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNav(item.id)}
                        className={`h-11 px-3 flex items-center gap-3 text-sm text-left ${
                          active
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                            : 'text-[var(--text)] hover:bg-[var(--accent-soft)]'
                        }`}
                      >
                        <span>{item.icon(active)}</span>
                        <span className="flex-1">{L(item.labelId, item.labelEn)}</span>
                        {item.id === 'pin' && wishlistCount > 0 && (
                          <span className="font-mono text-[10px] tabnum px-1.5 bg-[var(--surface-well)] text-[var(--text)] border border-[var(--border-strong)]">
                            {wishlistCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </nav>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Platinum Control Strip (Bottom 5 Primary Items) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[58px] bg-[var(--surface)] border-t border-[var(--border-strong)] shadow-[inset_0_1px_0_var(--bevel-light)] grid grid-cols-5 px-1 py-1 gap-1"
        aria-label="Mobile Control Strip"
      >
        {NAV_ITEMS.filter((n) => n.mobilePrimary).map((item) => {
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-[2px] border text-[10px] ${
                active
                  ? 'bg-[var(--surface-alt)] border-[var(--border-strong)] shadow-[inset_1px_1px_0_var(--bevel-dark),inset_-1px_-1px_0_var(--bevel-light)] text-[var(--accent)] font-bold'
                  : 'bg-[var(--surface)] border-transparent text-[var(--text)]'
              }`}
            >
              <span className="relative">
                {item.icon(active)}
                {item.id === 'pin' && wishlistCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 flex items-center justify-center font-mono text-[9px] tabnum bg-[var(--accent)] text-[var(--accent-ink)] border border-[var(--border-strong)] leading-none">
                    {wishlistCount}
                  </span>
                )}
              </span>
              <span className="leading-none">{L(item.labelId, item.labelEn)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
