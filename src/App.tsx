import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppShell } from './components/AppShell';
import { ArmorView } from './components/ArmorView';
import { BuildSimulatorView } from './components/BuildSimulatorView';
import { CommandPalette } from './components/CommandPalette';
import { InfoView } from './components/InfoView';
import { InspectorDrawer } from './components/InspectorDrawer';
import { MonstersView } from './components/MonstersView';
import { OverviewView } from './components/OverviewView';
import { WeaponsView } from './components/WeaponsView';
import { WishlistView } from './components/WishlistView';
import { loadDecos, loadSkills, WEAPON_META_MAP } from './data/dbLoader';
import { aggregateWishlistMats, buildArmorPiece, computeBuild } from './lib/mhguMath';
import {
  createBackupJson,
  loadActiveBuild,
  loadExamBest,
  loadLang,
  loadLessonsDone,
  loadMatDone,
  loadSavedBuilds,
  loadTheme,
  loadWishlist,
  parseBackupJson,
  saveActiveBuild,
  saveExamBest,
  saveLang,
  saveLessonsDone,
  saveMatDone,
  saveSavedBuilds,
  saveTheme,
  saveWishlist,
} from './lib/storage';
import type {
  ArmorSetTuple,
  BuildState,
  DecoTuple,
  InfoTabId,
  InspectorTarget,
  LangId,
  SkillRecord,
  ThemeId,
  ToastMessage,
  ViewId,
  WeaponClassKey,
  WeaponRecord,
  WishlistItem,
} from './types/mhgu';

const THEME_ORDER: ThemeId[] = ['station', 'ibm', 'crt'];
const THEME_META_COLOR: Record<ThemeId, string> = {
  station: '#9aa0ad',
  ibm: '#7f8794',
  crt: '#1b1d22',
};

export default function App() {
  const [view, setView] = useState<ViewId>('hub');
  const [weaponClass, setWeaponClass] = useState<WeaponClassKey>('gs');
  const [infoTab, setInfoTab] = useState<InfoTabId>('items');
  const [focusMonsterId, setFocusMonsterId] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeId>(() => loadTheme());
  const [lang, setLang] = useState<LangId>(() => loadLang());

  const [wishlist, setWishlist] = useState<WishlistItem[]>(() => loadWishlist());
  const [matDone, setMatDone] = useState<Record<string, boolean>>(() => loadMatDone());
  const [activeBuild, setActiveBuild] = useState<BuildState>(() => loadActiveBuild());
  const [savedBuilds, setSavedBuilds] = useState<BuildState[]>(() => loadSavedBuilds());
  const [lessonsDone, setLessonsDone] = useState<Record<string, boolean>>(() => loadLessonsDone());
  const [examBest, setExamBest] = useState<{ score: number; total: number } | null>(() => loadExamBest());

  const [skillsDb, setSkillsDb] = useState<SkillRecord[]>([]);
  const [decosDb, setDecosDb] = useState<DecoTuple[]>([]);

  const [inspector, setInspector] = useState<InspectorTarget>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);

  const L = useCallback((id: string, en: string) => (lang === 'en' ? en : id), [lang]);

  const pushToast = useCallback((text: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  // Apply theme to <html> & theme-color meta
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_META_COLOR[theme]);
  }, [theme]);

  useEffect(() => {
    saveLang(lang);
    document.documentElement.setAttribute('lang', lang);
  }, [lang]);

  useEffect(() => {
    saveWishlist(wishlist);
  }, [wishlist]);

  useEffect(() => {
    saveMatDone(matDone);
  }, [matDone]);

  useEffect(() => {
    saveActiveBuild(activeBuild);
  }, [activeBuild]);

  useEffect(() => {
    saveSavedBuilds(savedBuilds);
  }, [savedBuilds]);

  useEffect(() => {
    saveLessonsDone(lessonsDone);
  }, [lessonsDone]);

  // Warm small skill & deco DBs for live Hub & Build EFR computation
  useEffect(() => {
    loadSkills().then(setSkillsDb).catch(() => undefined);
    loadDecos().then(setDecosDb).catch(() => undefined);
  }, []);

  // Global keyboard shortcuts (Ctrl+K / Cmd+K, Escape)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.key === 'Escape') {
        if (commandOpen) setCommandOpen(false);
        else if (inspector) setInspector(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandOpen, inspector]);

  // Register offline service worker silently (bypass HTTP cache for sw.js checks)
  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          reg.update().catch(() => undefined);
        })
        .catch(() => undefined);
    }
  }, []);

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

  const buildComp = useMemo(
    () => computeBuild(activeBuild, skillMap, decoMap),
    [activeBuild, skillMap, decoMap],
  );

  const aggMats = useMemo(() => aggregateWishlistMats(wishlist), [wishlist]);
  const matDoneCount = useMemo(
    () => aggMats.filter((m) => !!matDone[m.name]).length,
    [aggMats, matDone],
  );

  const handleNavigate = (
    nextView: ViewId,
    opts?: { weaponClass?: WeaponClassKey; infoTab?: InfoTabId; monsterId?: string },
  ) => {
    setView(nextView);
    if (opts?.weaponClass) setWeaponClass(opts.weaponClass);
    if (opts?.infoTab) setInfoTab(opts.infoTab);
    if (opts?.monsterId) setFocusMonsterId(opts.monsterId);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handlePinItem = (item: WishlistItem) => {
    setWishlist((prev) => {
      if (prev.some((x) => x.uid === item.uid)) {
        pushToast(`${item.title} ${L('sudah ada di Pin.', 'is already pinned.')}`);
        return prev;
      }
      pushToast(`${L('Ditambahkan ke Pin:', 'Pinned:')} ${item.title}`);
      return [item, ...prev];
    });
  };

  const handlePinMany = (items: WishlistItem[]) => {
    setWishlist((prev) => {
      const seen = new Set(prev.map((x) => x.uid));
      const added = items.filter((it) => !seen.has(it.uid));
      if (!added.length) {
        pushToast(L('Semua target sudah ada di Pin.', 'All targets are already pinned.'));
        return prev;
      }
      pushToast(L(`${added.length} item ditambahkan ke Pin.`, `${added.length} items pinned.`));
      return [...added, ...prev];
    });
  };

  const handleEquipWeapon = (cls: WeaponClassKey, w: WeaponRecord, lvIdx: number) => {
    const lv = w.levels[lvIdx] || w.levels[w.levels.length - 1];
    if (!lv) return;
    const hunterCls = WEAPON_META_MAP[cls].cls;
    setActiveBuild((prev) => ({
      ...prev,
      cls: hunterCls,
      weapon: {
        cls,
        id: w.id,
        lv: lv.lv,
        name: lv.name,
        raw: lv.raw,
        aff: lv.aff,
        def: lv.def,
        sl: lv.sl,
        el: lv.el || w.el,
        ev: lv.ev ?? w.ev,
        sb: lv.sb || w.sb,
        sp2: lv.sp2 || w.sp2,
        sh: lv.sh,
        mats: [...(lv.fg?.c || []), ...(lv.fg?.u || [])],
      },
      decos: { ...prev.decos, weapon: [] },
    }));
    pushToast(`${L('Senjata dipasang:', 'Equipped:')} ${lv.name}`);
  };

  const handleEquipArmorPiece = (set: ArmorSetTuple, partIdx: number) => {
    const ep = buildArmorPiece(set, partIdx);
    if (!ep) return;
    setActiveBuild((prev) => ({
      ...prev,
      cls: ep.clsCode === 'G' ? 'G' : ep.clsCode === 'B' ? 'B' : prev.cls,
      pieces: { ...prev.pieces, [ep.part]: ep },
      decos: { ...prev.decos, [ep.part]: [] },
    }));
    pushToast(`${L('Armor dipasang:', 'Equipped:')} ${ep.name}`);
  };

  const handleSaveBuildToList = (b: BuildState) => {
    const stamped: BuildState = { ...b, id: `saved-${Date.now()}` };
    setSavedBuilds((prev) => [stamped, ...prev].slice(0, 20));
    pushToast(`${L('Build disimpan:', 'Saved build:')} ${b.title}`);
  };

  const handleExportBackup = () =>
    createBackupJson({
      theme,
      lang,
      wishlist,
      matDone,
      activeBuild,
      savedBuilds,
      lessonsDone,
    });

  const handleImportBackup = (raw: string): boolean => {
    const parsed = parseBackupJson(raw);
    if (!parsed) {
      pushToast(L('Format backup JSON tidak valid.', 'Invalid backup JSON format.'));
      return false;
    }
    setTheme(parsed.theme);
    setLang(parsed.lang);
    setWishlist(parsed.wishlist);
    setMatDone(parsed.matDone);
    setActiveBuild(parsed.activeBuild);
    setSavedBuilds(parsed.savedBuilds);
    setLessonsDone(parsed.lessonsDone);
    pushToast(L('Data berhasil dipulihkan.', 'Backup restored.'));
    return true;
  };

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        view={view}
        onNavigate={(v) => handleNavigate(v)}
        theme={theme}
        onCycleTheme={() => {
          const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length];
          setTheme(next);
        }}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
        wishlistCount={wishlist.length}
        onOpenCommand={() => setCommandOpen(true)}
        inspectorOpen={inspector !== null}
        onCloseInspector={() => setInspector(null)}
        inspectorContent={
          <InspectorDrawer
            target={inspector}
            lang={lang}
            onClose={() => setInspector(null)}
            onInspect={setInspector}
            onPinItem={handlePinItem}
            onEquipWeapon={handleEquipWeapon}
            onEquipArmorPiece={handleEquipArmorPiece}
            onOpenMonster={(id) => {
              setInspector(null);
              handleNavigate('monsters', { monsterId: id });
            }}
          />
        }
      >
        {view === 'hub' && (
          <OverviewView
            lang={lang}
            activeBuild={activeBuild}
            buildComp={buildComp}
            wishlist={wishlist}
            matDoneCount={matDoneCount}
            totalUniqueMats={aggMats.length}
            onNavigate={handleNavigate}
          />
        )}

        {view === 'weapons' && (
          <WeaponsView
            weaponClass={weaponClass}
            onChangeClass={setWeaponClass}
            lang={lang}
            onInspect={setInspector}
            onPinItem={handlePinItem}
            onEquipWeapon={handleEquipWeapon}
          />
        )}

        {view === 'armor' && (
          <ArmorView
            lang={lang}
            onInspect={setInspector}
            onPinItem={handlePinItem}
            onEquipArmorPiece={handleEquipArmorPiece}
          />
        )}

        {view === 'monsters' && (
          <MonstersView lang={lang} initialMonsterId={focusMonsterId} />
        )}

        {view === 'build' && (
          <BuildSimulatorView
            build={activeBuild}
            savedBuilds={savedBuilds}
            lang={lang}
            onUpdateBuild={setActiveBuild}
            onSaveBuildToList={handleSaveBuildToList}
            onDeleteSavedBuild={(id) => setSavedBuilds((prev) => prev.filter((x) => x.id !== id))}
            onLoadSavedBuild={(b) => {
              setActiveBuild(b);
              pushToast(`${L('Build dimuat:', 'Loaded build:')} ${b.title}`);
            }}
            onInspect={setInspector}
            onPinMany={handlePinMany}
            onToast={pushToast}
          />
        )}

        {view === 'info' && (
          <InfoView
            tab={infoTab}
            onChangeTab={setInfoTab}
            lang={lang}
            lessonsDone={lessonsDone}
            onToggleLesson={(id) =>
              setLessonsDone((prev) => ({ ...prev, [id]: !prev[id] }))
            }
            examBest={examBest}
            onSaveExamBest={(score, total) => {
              setExamBest((prev) => {
                if (!prev || score >= prev.score) {
                  saveExamBest(score, total);
                  return { score, total };
                }
                return prev;
              });
            }}
            onInspect={setInspector}
            onPinItem={handlePinItem}
          />
        )}

        {view === 'pin' && (
          <WishlistView
            wishlist={wishlist}
            matDone={matDone}
            lang={lang}
            onToggleMatDone={(name) =>
              setMatDone((prev) => ({ ...prev, [name]: !prev[name] }))
            }
            onRemoveItem={(uid) => setWishlist((prev) => prev.filter((x) => x.uid !== uid))}
            onClearAll={() => {
              setWishlist([]);
              setMatDone({});
            }}
            onInspect={setInspector}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onToast={pushToast}
          />
        )}
      </AppShell>

      <CommandPalette
        open={commandOpen}
        lang={lang}
        onClose={() => setCommandOpen(false)}
        onNavigate={handleNavigate}
        onInspect={setInspector}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-20 lg:bottom-5 right-4 z-[60] flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.16 }}
              className="panel-elevated px-3.5 py-2 text-xs font-medium text-[var(--text)] border-l-[3px] border-l-[var(--accent)]"
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
