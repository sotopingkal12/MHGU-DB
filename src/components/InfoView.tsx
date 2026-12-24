import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, Search, X } from 'lucide-react';
import { loadDecos, loadGuides, loadItems, loadSkills } from '../data/dbLoader';
import { formatSlots } from '../lib/mhguMath';
import type {
  DecoTuple,
  GuidesDatabase,
  InfoTabId,
  InspectorTarget,
  ItemTuple,
  LangId,
  SkillRecord,
  WishlistItem,
} from '../types/mhgu';
import { CentrifugeEmptyState } from './CentrifugeVisuals';
import { SlotGlyph } from './Icons';

interface InfoViewProps {
  tab: InfoTabId;
  onChangeTab: (tab: InfoTabId) => void;
  lang: LangId;
  lessonsDone: Record<string, boolean>;
  onToggleLesson: (id: string) => void;
  examBest: { score: number; total: number } | null;
  onSaveExamBest: (score: number, total: number) => void;
  onInspect: (t: InspectorTarget) => void;
  onPinItem: (item: WishlistItem) => void;
}

export const InfoView: React.FC<InfoViewProps> = ({
  tab,
  onChangeTab,
  lang,
  lessonsDone,
  onToggleLesson,
  examBest,
  onSaveExamBest,
  onInspect,
  onPinItem,
}) => {
  const L = (id: string, en: string) => (lang === 'en' ? en : id);

  const [items, setItems] = useState<ItemTuple[]>([]);
  const [skills, setSkills] = useState<SkillRecord[]>([]);
  const [decos, setDecos] = useState<DecoTuple[]>([]);
  const [guides, setGuides] = useState<GuidesDatabase | null>(null);
  const [loading, setLoading] = useState(false);

  const [query, setQuery] = useState('');
  const [itemLimit, setItemLimit] = useState(60);
  const [skillCat, setSkillCat] = useState('ALL');
  const [decoSlot, setDecoSlot] = useState(0);

  // Guides & Exam
  const [guideMode, setGuideMode] = useState<'lessons' | 'exam'>('lessons');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [examIdx, setExamIdx] = useState(0);
  const [examAnswers, setExamAnswers] = useState<Record<number, number>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const load = async () => {
      try {
        if (tab === 'items' && !items.length) {
          const d = await loadItems();
          if (alive) setItems(d);
        } else if (tab === 'skills' && !skills.length) {
          const d = await loadSkills();
          if (alive) setSkills(d);
        } else if (tab === 'decos' && !decos.length) {
          const d = await loadDecos();
          if (alive) setDecos(d);
        } else if (tab === 'guides' && !guides) {
          const d = await loadGuides();
          if (alive) {
            setGuides(d);
            const first = d.chapters[0]?.lessons[0]?.id;
            if (first) setActiveLessonId(first);
          }
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [tab]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (!q) return true;
      return (
        it[1].toLowerCase().includes(q) ||
        it[5].some((m) => m[1].toLowerCase().includes(q)) ||
        it[7].some((g) => g[1].toLowerCase().includes(q))
      );
    });
  }, [items, query]);

  const skillCats = useMemo(() => {
    const s = new Set<string>();
    for (const sk of skills) if (sk.c) s.add(sk.c);
    return Array.from(s).sort();
  }, [skills]);

  const filteredSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills.filter((s) => {
      if (skillCat !== 'ALL' && s.c !== skillCat) return false;
      if (!q) return true;
      return (
        s.n.toLowerCase().includes(q) ||
        s.l.some((lv) => lv[1].toLowerCase().includes(q) || lv[2].toLowerCase().includes(q))
      );
    });
  }, [skills, query, skillCat]);

  const filteredDecos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return decos.filter((d) => {
      if (decoSlot > 0 && d[2] !== decoSlot) return false;
      if (!q) return true;
      return (
        d[1].toLowerCase().includes(q) ||
        d[3].toLowerCase().includes(q) ||
        d[5].toLowerCase().includes(q)
      );
    });
  }, [decos, query, decoSlot]);

  const activeLesson = useMemo(() => {
    if (!guides || !activeLessonId) return null;
    for (const ch of guides.chapters) {
      const found = ch.lessons.find((l) => l.id === activeLessonId);
      if (found) return { ch, lesson: found };
    }
    return null;
  }, [guides, activeLessonId]);

  const examScore = useMemo(() => {
    if (!guides) return 0;
    return guides.exam.reduce((acc, q, i) => acc + (examAnswers[i] === q.ans ? 1 : 0), 0);
  }, [guides, examAnswers]);

  return (
    <div className="space-y-4">
      {/* Sub-navigation segmented bar */}
      <div className="panel-backlit p-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1">
        {([
          ['items', L('Bahan & Drop', 'Items & Drops')],
          ['skills', L('Skill (205)', 'Skills (205)')],
          ['decos', L('Jewel (242)', 'Jewels (242)')],
          ['guides', L('Panduan & Ujian', 'Guides & Exam')],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              onChangeTab(id);
              setQuery('');
            }}
            className={`h-9 text-xs font-medium rounded-[2px] transition-colors ${
              tab === id
                ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                : 'text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Shared Search / Filter bar for Items / Skills / Decos */}
      {tab !== 'guides' && (
        <div className="panel-backlit p-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <div className="flex-1 flex items-center gap-2 panel-well px-2.5 h-9">
            <Search size={14} className="text-[var(--text-muted)] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setItemLimit(60);
              }}
              placeholder={
                tab === 'items'
                  ? L('Cari nama bahan, monster, atau map…', 'Search item, monster, or map…')
                  : tab === 'skills'
                    ? L('Cari nama skill atau efek…', 'Search skill or effect…')
                    : L('Cari jewel atau skill…', 'Search jewel or skill…')
              }
              className="flex-1 bg-transparent text-xs outline-none"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear">
                <X size={13} className="text-[var(--text-muted)]" />
              </button>
            )}
          </div>

          {tab === 'skills' && (
            <select
              value={skillCat}
              onChange={(e) => setSkillCat(e.target.value)}
              className="keycap-btn h-9 px-2.5 text-xs bg-[var(--surface)]"
            >
              <option value="ALL">{L('Semua Kategori', 'All Categories')}</option>
              {skillCats.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          )}

          {tab === 'decos' && (
            <select
              value={decoSlot}
              onChange={(e) => setDecoSlot(Number(e.target.value))}
              className="keycap-btn h-9 px-2.5 text-xs bg-[var(--surface)]"
            >
              <option value={0}>{L('Semua Slot', 'All Slots')}</option>
              <option value={1}>1 Slot</option>
              <option value={2}>2 Slots</option>
              <option value={3}>3 Slots</option>
            </select>
          )}
        </div>
      )}

      {loading && (
        <div className="panel-backlit p-6 text-center text-xs text-[var(--text-muted)]">
          {L('Memuat database…', 'Loading database…')}
        </div>
      )}

      {/* ITEMS */}
      {!loading && tab === 'items' && (
        <div className="space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] px-1">
            {filteredItems.length} {L('item ditemukan', 'items')}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {filteredItems.slice(0, itemLimit).map((it) => (
              <button
                key={it[0]}
                type="button"
                onClick={() => onInspect({ kind: 'material', name: it[1] })}
                className="panel-backlit p-3 text-left hover:border-[var(--accent)] transition-colors flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text)] leading-snug">{it[1]}</span>
                  {it[4] > 0 && (
                    <span className="font-mono text-[10px] tabnum px-1.5 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] rounded-[2px] shrink-0">
                      {it[4]}%
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between font-mono text-[10px] tabnum text-[var(--text-muted)]">
                  <span>Sell {it[3]}z</span>
                  <span>
                    {it[5].length}M · {it[6].length}Q · {it[7].length}G
                  </span>
                </div>
              </button>
            ))}
          </div>
          {filteredItems.length > itemLimit && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setItemLimit((l) => l + 60)}
                className="keycap-btn h-9 px-5 text-xs font-medium"
              >
                {L(`Muat lebih banyak (${filteredItems.length - itemLimit} lagi)`, `Load more (${filteredItems.length - itemLimit} more)`)}
              </button>
            </div>
          )}
        </div>
      )}

      {/* SKILLS */}
      {!loading && tab === 'skills' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredSkills.map((sk) => (
            <div key={sk.n} className="panel-backlit p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onInspect({ kind: 'skill', name: sk.n })}
                  className="text-sm font-semibold text-[var(--text)] hover:text-[var(--accent)] text-left"
                >
                  {sk.n}
                </button>
                <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 bg-[var(--surface-well)] border border-[var(--border)] text-[var(--text-muted)]">
                  {sk.c}
                </span>
              </div>
              <div className="divide-y divide-[var(--border)] text-xs">
                {[...sk.l]
                  .sort((a, b) => b[0] - a[0])
                  .map(([pts, name, desc], i) => (
                    <div key={i} className="py-1.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text)]">{name}</span>
                        <span
                          className={`font-mono text-[10px] tabnum font-semibold ${
                            pts > 0 ? 'text-[var(--ok)]' : 'text-[var(--bad)]'
                          }`}
                        >
                          {pts > 0 ? `+${pts}` : pts}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-snug">{desc}</p>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DECOS */}
      {!loading && tab === 'decos' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {filteredDecos.map((d) => (
            <div key={d[0]} className="panel-backlit p-3 space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspect({ kind: 'deco', id: d[0] })}
                    className="text-xs font-semibold text-[var(--text)] hover:text-[var(--accent)] text-left"
                  >
                    {d[1]}
                  </button>
                  <SlotGlyph count={d[2]} size={9} />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[11px] tabnum">
                  <span className="text-[var(--ok)]">
                    {d[3]} +{d[4]}
                  </span>
                  {d[5] && d[6] !== 0 && (
                    <span className="text-[var(--bad)]">
                      {d[5]} {d[6]}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-[var(--border)]">
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  {formatSlots(d[2])}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onPinItem({
                      uid: `deco-${d[0]}`,
                      type: 'deco',
                      title: d[1],
                      sub: `${d[3]} +${d[4]}`,
                      mats: (d[7]?.[0]?.[1] || []).map(([n, q]) => `${n} x${q}`),
                    })
                  }
                  className="keycap-btn h-7 px-2 text-[10px] inline-flex items-center gap-1"
                >
                  <Bookmark size={11} /> Pin
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* GUIDES & EXAM */}
      {!loading && tab === 'guides' && guides && (
        <div className="space-y-4">
          <div className="panel-backlit p-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex panel-well p-0.5 gap-0.5">
              <button
                type="button"
                onClick={() => setGuideMode('lessons')}
                className={`h-8 px-3 text-xs font-medium rounded-[2px] ${
                  guideMode === 'lessons'
                    ? 'bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {L('Materi (5 Bab)', 'Lessons (5 Chapters)')}
              </button>
              <button
                type="button"
                onClick={() => setGuideMode('exam')}
                className={`h-8 px-3 text-xs font-medium rounded-[2px] ${
                  guideMode === 'exam'
                    ? 'bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {L(`Ujian (${guides.exam.length})`, `Exam (${guides.exam.length})`)}
              </button>
            </div>
            {examBest && (
              <span className="font-mono text-[11px] tabnum text-[var(--text-muted)] px-2">
                {L('Skor terbaik:', 'Best score:')} {examBest.score}/{examBest.total}
              </span>
            )}
          </div>

          {guideMode === 'lessons' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <aside className="lg:col-span-4 panel-backlit p-2.5 space-y-2.5">
                {guides.chapters.map((ch) => (
                  <div key={ch.id} className="space-y-1">
                    <div className="px-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] font-semibold">
                      {ch.code || ch.id.toUpperCase()} · {ch.title}
                    </div>
                    <div className="space-y-0.5">
                      {ch.lessons.map((ls) => {
                        const active = ls.id === activeLessonId;
                        const done = !!lessonsDone[ls.id];
                        return (
                          <button
                            key={ls.id}
                            type="button"
                            onClick={() => setActiveLessonId(ls.id)}
                            className={`w-full px-2.5 py-2 rounded-[2px] text-left text-xs flex items-center justify-between gap-2 ${
                              active
                                ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-medium'
                                : 'hover:bg-[var(--surface-alt)] text-[var(--text)]'
                            }`}
                          >
                            <span className="truncate">
                              {ls.code} {ls.title}
                            </span>
                            {done && <Check size={13} className="shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </aside>

              <article className="lg:col-span-8 panel-backlit p-4 sm:p-5 space-y-4">
                {!activeLesson ? (
                  <CentrifugeEmptyState title={L('Pilih pelajaran', 'Select a lesson')} />
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                          {activeLesson.ch.title} · {activeLesson.lesson.code}
                        </div>
                        <h3 className="mt-1 text-lg font-semibold tracking-tight text-[var(--text)]">
                          {activeLesson.lesson.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleLesson(activeLesson.lesson.id)}
                        className={`h-8 px-3 text-xs font-medium inline-flex items-center gap-1.5 rounded-[2px] border ${
                          lessonsDone[activeLesson.lesson.id]
                            ? 'bg-[var(--ok-soft)] border-[var(--ok)] text-[var(--ok)]'
                            : 'keycap-btn'
                        }`}
                      >
                        <Check size={13} />
                        {lessonsDone[activeLesson.lesson.id]
                          ? L('Selesai', 'Completed')
                          : L('Tandai Selesai', 'Mark Done')}
                      </button>
                    </div>

                    <p className="text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed">
                      {activeLesson.lesson.summary}
                    </p>

                    <div
                      className="guide-prose text-xs sm:text-[13px] leading-relaxed text-[var(--text)]"
                      dangerouslySetInnerHTML={{ __html: activeLesson.lesson.concept }}
                    />

                    {activeLesson.lesson.points.length > 0 && (
                      <ul className="space-y-2 border-t border-[var(--border)] pt-3">
                        {activeLesson.lesson.points.map((pt, idx) => (
                          <li
                            key={idx}
                            className="guide-prose panel-well px-3 py-2 text-xs leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: pt }}
                          />
                        ))}
                      </ul>
                    )}

                    {activeLesson.lesson.case && (
                      <div
                        className="guide-prose panel-well p-3 text-xs leading-relaxed border-[var(--accent)]"
                        dangerouslySetInnerHTML={{ __html: activeLesson.lesson.case }}
                      />
                    )}
                  </>
                )}
              </article>
            </div>
          ) : (
            <div className="panel-backlit p-4 sm:p-5 space-y-4">
              {guides.exam[examIdx] && (
                <>
                  <div className="flex items-center justify-between font-mono text-[11px] tabnum text-[var(--text-muted)]">
                    <span>
                      {L('Pertanyaan', 'Question')} {examIdx + 1} / {guides.exam.length}
                    </span>
                    {examSubmitted && (
                      <span className="font-semibold text-[var(--accent)]">
                        {L('Skor:', 'Score:')} {examScore}/{guides.exam.length}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold leading-snug text-[var(--text)]">
                    {guides.exam[examIdx].q}
                  </p>

                  <div className="space-y-2">
                    {guides.exam[examIdx].opts.map((opt, oi) => {
                      const picked = examAnswers[examIdx] === oi;
                      const correct = guides.exam[examIdx].ans === oi;
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => {
                            if (examSubmitted) return;
                            setExamAnswers((prev) => ({ ...prev, [examIdx]: oi }));
                          }}
                          className={`w-full px-3 py-2.5 text-left text-xs rounded-[2px] border transition-colors ${
                            examSubmitted && correct
                              ? 'bg-[var(--ok-soft)] border-[var(--ok)] text-[var(--ok)] font-semibold'
                              : examSubmitted && picked && !correct
                                ? 'bg-[var(--bad-soft)] border-[var(--bad)] text-[var(--bad)]'
                                : picked
                                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text)] font-medium'
                                  : 'panel-well hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {examSubmitted && (
                    <div className="panel-well p-3 text-xs leading-relaxed text-[var(--text-muted)]">
                      {guides.exam[examIdx].exp}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={examIdx === 0}
                        onClick={() => setExamIdx((i) => Math.max(0, i - 1))}
                        className="keycap-btn h-8 px-3 text-xs disabled:opacity-40"
                      >
                        {L('Sebelumnya', 'Prev')}
                      </button>
                      <button
                        type="button"
                        disabled={examIdx >= guides.exam.length - 1}
                        onClick={() => setExamIdx((i) => Math.min(guides.exam.length - 1, i + 1))}
                        className="keycap-btn h-8 px-3 text-xs disabled:opacity-40"
                      >
                        {L('Berikutnya', 'Next')}
                      </button>
                    </div>
                    {!examSubmitted ? (
                      <button
                        type="button"
                        onClick={() => {
                          setExamSubmitted(true);
                          onSaveExamBest(examScore, guides.exam.length);
                        }}
                        className="keycap-accent h-8 px-4 text-xs font-medium"
                      >
                        {L('Periksa Jawaban', 'Submit Exam')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setExamSubmitted(false);
                          setExamAnswers({});
                          setExamIdx(0);
                        }}
                        className="keycap-btn h-8 px-4 text-xs"
                      >
                        {L('Ulangi Ujian', 'Retry Exam')}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
