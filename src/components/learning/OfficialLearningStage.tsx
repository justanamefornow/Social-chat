import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Copy,
  Download,
  FileJson,
  Inbox,
  Link2,
  Network,
  PenLine,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  LearnerProfileMetrics,
  LearningArticle,
  LearningDepthPreference,
  LearningProposal,
} from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  DEFAULT_LEARNER_METRICS,
  computeDisciplineProgress,
  formatProposalAsMarkdown,
  prioritizeDisciplinesBySubjects,
  rankAndFilterLearningItems,
} from '../../engine/learning';
import { triggerFileDownload } from '../../utils/export';
import { FluentEmoji } from '../FluentEmoji';
import { WikiGraphCanvas } from './WikiGraphCanvas';
import { LearningProposalModal } from './LearningProposalModal';
import { LearningCommentThread } from './LearningCommentThread';

function renderInlineFormatted(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] font-mono text-[12px] text-neutral-800 dark:text-[#ECECEF]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderAcademicMarkdown(md: string): React.ReactNode {
  const lines = md.split('\n');
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-neutral-700 dark:text-[#ECECEF]/90">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF] pt-2">
              {renderInlineFormatted(trimmed.slice(4))}
            </h3>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF] pt-3 pb-1 border-b border-neutral-200/70 dark:border-[#27272E]"
            >
              {renderInlineFormatted(trimmed.slice(3))}
            </h2>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h1 key={idx} className="text-2xl font-bold text-neutral-900 dark:text-[#ECECEF] pt-1">
              {renderInlineFormatted(trimmed.slice(2))}
            </h1>
          );
        }
        if (trimmed.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              className="p-3.5 rounded-xl border-l-3 border-[var(--accent)] bg-neutral-50 dark:bg-[#151518] text-sm text-neutral-700 dark:text-[#ECECEF]"
            >
              {renderInlineFormatted(trimmed.slice(2))}
            </blockquote>
          );
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          const num = trimmed.match(/^(\d+)\./)?.[1];
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="font-mono text-xs font-semibold text-[var(--accent)] mt-1 shrink-0">
                {num}.
              </span>
              <span>{renderInlineFormatted(trimmed.replace(/^\d+\.\s+/, ''))}</span>
            </div>
          );
        }
        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="text-[var(--accent)] mt-1 shrink-0">•</span>
              <span>{renderInlineFormatted(trimmed.replace(/^[-*]\s+/, ''))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatted(trimmed)}</p>;
      })}
    </div>
  );
}

export const OfficialLearningStage: React.FC = () => {
  const {
    state,
    updateSocial,
    enterLearningSpace,
    openSettingsTab,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const learning = social?.learning;

  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [proposalTarget, setProposalTarget] = useState<LearningArticle | null>(null);
  const [queueDrawerOpen, setQueueDrawerOpen] = useState(false);

  const activeItem = useMemo(() => {
    if (!learning) return null;
    return (
      learning.items.find((it) => it.id === learning.activeItemId) ||
      learning.items[0] ||
      null
    );
  }, [learning]);

  const activeDiscipline = useMemo(() => {
    if (!learning || !activeItem) return learning?.disciplines[0] || null;
    return (
      learning.disciplines.find((d) => d.id === activeItem.disciplineId) ||
      learning.disciplines[0] ||
      null
    );
  }, [learning, activeItem]);

  if (!social || !learning) return null;

  const completedSet = new Set(learning.completedLessonIds || []);
  const currentUser = social.users[social.currentUserId];

  const activeLesson =
    activeItem?.lessons && learning.activeLessonId
      ? activeItem.lessons.find((l) => l.id === learning.activeLessonId) || null
      : null;

  const toggleCompletion = (id: string) => {
    updateSocial((s) => {
      const curr = s.learning.completedLessonIds || [];
      const exists = curr.includes(id);
      return {
        ...s,
        learning: {
          ...s.learning,
          completedLessonIds: exists ? curr.filter((x) => x !== id) : [...curr, id],
        },
      };
    });
  };

  const openProposalFor = (item: LearningArticle | null) => {
    setProposalTarget(item);
    setProposalModalOpen(true);
  };

  const handleProposalSubmitted = (proposal: LearningProposal, msg: string) => {
    updateSocial((s) => ({
      ...s,
      learning: {
        ...s.learning,
        proposals: [proposal, ...(s.learning.proposals || [])],
      },
    }));
    setQueueDrawerOpen(true);
    showToast(msg);
  };

  const handleCopyProposalMarkdown = async (prop: LearningProposal) => {
    const discName =
      learning.disciplines.find((d) => d.id === prop.disciplineId)?.name || prop.disciplineId;
    const md = formatProposalAsMarkdown(prop, discName);
    try {
      await navigator.clipboard.writeText(md);
      showToast('Copied proposal as Markdown');
    } catch {
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      triggerFileDownload(blob, `${prop.id}.md`);
      showToast('Downloaded proposal Markdown');
    }
  };

  const handleExportProposalJson = (prop: LearningProposal) => {
    const blob = new Blob([JSON.stringify(prop, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerFileDownload(blob, `proposal-${prop.id}.json`);
    showToast('Exported proposal JSON');
  };

  const discProgress = activeDiscipline
    ? computeDisciplineProgress(
        learning.items,
        activeDiscipline.id,
        learning.completedLessonIds || []
      )
    : { completed: 0, total: 0, percent: 0 };

  const connectedArticles = (activeItem?.linkedIds || [])
    .map((id) => learning.items.find((it) => it.id === id))
    .filter(Boolean) as LearningArticle[];

  const selectedTags = learning.selectedSubjects || [];
  const learnerMetrics: LearnerProfileMetrics = {
    ...DEFAULT_LEARNER_METRICS,
    ...(learning.learnerMetrics || {}),
  };

  const rankedItems = rankAndFilterLearningItems(learning.items, {
    selectedTags,
    metrics: learnerMetrics,
  });

  const orderedDisciplines = prioritizeDisciplinesBySubjects(
    learning.disciplines,
    selectedTags
  );

  const disciplineMap = new Map(learning.disciplines.map((d) => [d.id, d]));

  const updateDepthQuick = (depth: LearningDepthPreference) => {
    updateSocial(
      (s) => ({
        ...s,
        learning: {
          ...s.learning,
          learnerMetrics: {
            ...DEFAULT_LEARNER_METRICS,
            ...(s.learning.learnerMetrics || {}),
            depth,
            autofilledFromAge: false,
          },
        },
      }),
      false
    );
  };

  const paceLabel =
    learnerMetrics.paceStyle === 'plain'
      ? 'Plain Language'
      : learnerMetrics.paceStyle === 'academic'
      ? 'Academic Depth'
      : 'Balanced Pace';

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-white dark:bg-[#111113] relative">
      {/* Official Learning Top Mode Bar: Explore | Reader | WikiGraph + Proposals */}
      <div className="px-5 py-2 border-b border-neutral-200 dark:border-[#24242C] bg-neutral-50/70 dark:bg-[#141418] flex flex-wrap items-center justify-between gap-3 shrink-0 z-20">
        <div
          role="tablist"
          aria-label="Official Learning View Mode"
          className="inline-flex items-center p-0.5 rounded-xl bg-neutral-200/70 dark:bg-[#111113] border border-neutral-200/90 dark:border-[#27272E]"
        >
          <button
            role="tab"
            data-testid="learning-tab-library"
            aria-selected={learning.activeViewMode === 'library'}
            type="button"
            onClick={() => enterLearningSpace({ viewMode: 'library' })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
              learning.activeViewMode === 'library'
                ? 'bg-white dark:bg-[#1C1C22] text-neutral-900 dark:text-[#ECECEF] shadow-xs border border-neutral-200/80 dark:border-[#2A2A34]'
                : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] border border-transparent'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Explore</span>
          </button>
          <button
            role="tab"
            data-testid="learning-tab-reader"
            aria-selected={learning.activeViewMode === 'reader'}
            type="button"
            onClick={() => enterLearningSpace({ viewMode: 'reader' })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
              learning.activeViewMode === 'reader'
                ? 'bg-white dark:bg-[#1C1C22] text-neutral-900 dark:text-[#ECECEF] shadow-xs border border-neutral-200/80 dark:border-[#2A2A34]'
                : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] border border-transparent'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Reader</span>
          </button>
          <button
            role="tab"
            data-testid="learning-tab-wikigraph"
            aria-selected={learning.activeViewMode === 'wikigraph'}
            type="button"
            onClick={() => enterLearningSpace({ viewMode: 'wikigraph' })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
              learning.activeViewMode === 'wikigraph'
                ? 'bg-white dark:bg-[#1C1C22] text-neutral-900 dark:text-[#ECECEF] shadow-xs border border-neutral-200/80 dark:border-[#2A2A34]'
                : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] border border-transparent'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>3D WikiGraph</span>
          </button>
        </div>

        {/* Quiet Right Controls: Proposals Review Queue & Propose */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQueueDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              queueDrawerOpen
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-600 dark:text-[#CFCFD8] hover:bg-neutral-100 dark:hover:bg-[#232329]'
            }`}
          >
            <Inbox className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Proposals</span>
            <span className="px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-[#232329] font-mono text-[10px] tabular-nums">
              {learning.proposals.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openProposalFor(activeItem)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#2C2C36] bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF] hover:border-[var(--accent)]/60 transition-colors whitespace-nowrap"
          >
            <PenLine className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Propose Update</span>
          </button>
        </div>
      </div>

      {/* Main Content Area: Explore Library OR WikiGraph OR Editorial Reader */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {learning.activeViewMode === 'wikigraph' ? (
          <WikiGraphCanvas
            disciplines={learning.disciplines}
            items={learning.items}
            completedLessonIds={learning.completedLessonIds || []}
            selectedSubjects={selectedTags}
            onOpenArticle={(itemId) =>
              enterLearningSpace({ itemId, lessonId: null, viewMode: 'reader' })
            }
            onProposeForArticle={(item) => openProposalFor(item)}
          />
        ) : learning.activeViewMode === 'library' ? (
          <div
            data-testid="learning-library-view"
            className="flex-1 overflow-y-auto bg-white dark:bg-[#111113]"
          >
            <div className="max-w-5xl mx-auto px-5 sm:px-8 py-6 pb-20 space-y-8">
              {/* Calm Inclusive Header & Quick Starting-Depth Switcher */}
              <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-neutral-200/80 dark:border-[#24242C]">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-900 dark:text-[#ECECEF]">
                      Learning Library
                    </h1>
                    <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
                      {rankedItems.length} of {learning.items.length} guides open
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-500 dark:text-[#9A9AA6] leading-relaxed">
                    {learnerMetrics.autofilledFromAge && learnerMetrics.age ? (
                      <>
                        Starter pace tuned for <strong className="text-neutral-800 dark:text-[#ECECEF]">age {learnerMetrics.age}</strong> ({paceLabel}) — nothing is locked out, so you can explore any level freely.
                      </>
                    ) : (
                      <>
                        Open to every age and background. Pick interest tags or adjust your pace &amp; metrics in the bar above to bring the best starting points to the top.
                      </>
                    )}
                  </p>
                </div>

                {/* Quick Inclusive Depth Selector */}
                <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-[#17171C] border border-neutral-200/80 dark:border-[#262630] self-start md:self-auto shrink-0">
                  {([
                    { id: 'any', label: 'All Levels' },
                    { id: 'Foundational', label: 'Beginner' },
                    { id: 'Intermediate', label: 'Practical' },
                    { id: 'Advanced', label: 'Deep Dive' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDepthQuick(opt.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                        learnerMetrics.depth === opt.id
                          ? 'bg-white dark:bg-[#24242E] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                          : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </header>

              {/* Section 1: Tailored Starting Points */}
              <section className="space-y-3.5" aria-label="Recommended learning paths">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      {selectedTags.length > 0
                        ? 'Suggested Starting Points for Your Interests'
                        : 'Suggested Starting Points'}
                    </h2>
                  </div>
                  <span className="text-[11px] text-neutral-400 dark:text-[#787886]">
                    {learnerMetrics.strictFilter
                      ? 'Strict filter active'
                      : 'All levels remain accessible'}
                  </span>
                </div>

                {rankedItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-neutral-300 dark:border-[#2A2A34] p-10 text-center space-y-2.5">
                    <p className="text-sm font-medium text-neutral-800 dark:text-[#ECECEF]">
                      No items match your strict filter combination right now.
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                      Switch back to Inclusive mode so every topic stays open while keeping your
                      matches first.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        updateSocial(
                          (s) => ({
                            ...s,
                            learning: {
                              ...s.learning,
                              learnerMetrics: {
                                ...DEFAULT_LEARNER_METRICS,
                                ...(s.learning.learnerMetrics || {}),
                                strictFilter: false,
                              },
                            },
                          }),
                          false
                        )
                      }
                      className="mt-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500"
                    >
                      Show All Levels (Inclusive)
                    </button>
                  </div>
                ) : (
                  <div
                    data-testid="learning-recommended-grid"
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
                  >
                    {rankedItems.slice(0, 6).map((entry) => {
                      const { item, fitLabel, estimatedMinutes, matchedTags } = entry;
                      const disc = disciplineMap.get(item.disciplineId);
                      const lessonCount = item.lessons?.length || 0;
                      const doneLessons = item.lessons
                        ? item.lessons.filter((l) => completedSet.has(l.id)).length
                        : completedSet.has(item.id)
                        ? 1
                        : 0;
                      const totalUnits = lessonCount > 0 ? lessonCount : 1;
                      const pct = Math.round((doneLessons / totalUnits) * 100);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`learning-card-${item.id}`}
                          onClick={() =>
                            enterLearningSpace({
                              disciplineId: item.disciplineId,
                              itemId: item.id,
                              lessonId: null,
                              viewMode: 'reader',
                            })
                          }
                          className="group text-left rounded-xl bg-[#FAFAFA] dark:bg-[#16161B] border border-neutral-200/90 dark:border-[#25252E] hover:border-blue-500/50 dark:hover:border-blue-400/50 p-4 flex flex-col justify-between gap-3 transition-all hover:shadow-sm"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6] truncate">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: disc?.accentColor || '#2563eb' }}
                                />
                                <span className="truncate">{disc?.name || item.disciplineId}</span>
                              </span>
                              <span
                                className={`text-[10.5px] font-medium whitespace-nowrap ${
                                  matchedTags.length > 0
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-neutral-500 dark:text-[#8E8E9B]'
                                }`}
                              >
                                {fitLabel}
                              </span>
                            </div>

                            <div className="flex items-start gap-2.5">
                              <span className="mt-0.5 shrink-0">
                                <FluentEmoji emoji={item.icon} size={22} />
                              </span>
                              <div className="min-w-0">
                                <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug line-clamp-2">
                                  {item.title}
                                </h3>
                                <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-1 line-clamp-2 leading-relaxed">
                                  {item.summary}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-neutral-200/70 dark:border-[#24242D] space-y-2">
                            <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-[#8E8E9B]">
                              <span className="flex items-center gap-1.5">
                                <span>{item.difficulty || 'Foundational'}</span>
                                <span>·</span>
                                <span className="capitalize">{item.kind}</span>
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Clock className="w-3 h-3" />
                                ~{estimatedMinutes}m
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="flex-1 h-1 rounded-full bg-neutral-200 dark:bg-[#25252F] overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: disc?.accentColor || '#2563eb',
                                  }}
                                />
                              </div>
                              <span className="text-[11px] font-medium text-neutral-700 dark:text-[#D4D4DE] group-hover:text-blue-600 dark:group-hover:text-blue-400 inline-flex items-center gap-0.5 shrink-0">
                                <span>{doneLessons > 0 ? 'Continue' : 'Open'}</span>
                                <ArrowRight className="w-3 h-3" />
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Section 2: Browse Every Discipline (Never Gatekept) */}
              <section className="space-y-4" aria-label="Browse all disciplines">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    Browse by Discipline
                  </h2>
                  <button
                    type="button"
                    onClick={() => enterLearningSpace({ viewMode: 'wikigraph' })}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <Network className="w-3.5 h-3.5" />
                    <span>Explore 3D Knowledge Graph</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {orderedDisciplines.map((disc) => {
                    const discItems = learning.items.filter((it) => it.disciplineId === disc.id);
                    const prog = computeDisciplineProgress(
                      learning.items,
                      disc.id,
                      learning.completedLessonIds || []
                    );
                    return (
                      <div
                        key={disc.id}
                        className="rounded-xl bg-[#FAFAFA] dark:bg-[#15151A] border border-neutral-200/80 dark:border-[#24242D] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <FluentEmoji emoji={disc.icon} size={20} />
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                                {disc.name}
                              </h3>
                              <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] line-clamp-1">
                                {disc.description}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#8E8E9B] shrink-0">
                            {prog.completed}/{prog.total}
                          </span>
                        </div>

                        <div className="divide-y divide-neutral-200/70 dark:divide-[#23232C]">
                          {discItems.map((it) => {
                            const isDone =
                              it.lessons && it.lessons.length > 0
                                ? it.lessons.every((l) => completedSet.has(l.id))
                                : completedSet.has(it.id);
                            return (
                              <button
                                key={it.id}
                                type="button"
                                onClick={() =>
                                  enterLearningSpace({
                                    disciplineId: disc.id,
                                    itemId: it.id,
                                    lessonId: null,
                                    viewMode: 'reader',
                                  })
                                }
                                className="w-full py-2 flex items-center justify-between gap-2.5 text-left hover:bg-neutral-100/70 dark:hover:bg-[#1E1E26] px-2 -mx-2 rounded-lg transition-colors"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <FluentEmoji emoji={it.icon} size={16} />
                                  <span className="text-xs font-medium text-neutral-800 dark:text-[#E2E2EA] truncate">
                                    {it.title}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 text-[10.5px] text-neutral-400 dark:text-[#787886]">
                                  <span>{it.difficulty || 'Foundational'}</span>
                                  {isDone ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                  ) : (
                                    <ArrowRight className="w-3 h-3" />
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        ) : activeItem && activeDiscipline ? (
          <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111113]">
            <div className="max-w-3xl mx-auto px-6 sm:px-10 py-6 space-y-6">
              {/* Calm Back to Library & Reading Pace Bar */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="learning-back-to-library"
                  onClick={() => enterLearningSpace({ viewMode: 'library' })}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Explore Library</span>
                </button>
                <span className="text-[11px] font-medium text-neutral-400 dark:text-[#8E8E9B]">
                  {paceLabel}
                </span>
              </div>

              {/* Discipline Overview Header Bar */}
              <div className="rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FluentEmoji emoji={activeDiscipline.icon} size={20} />
                    <span className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-[#ECECEF]">
                      {activeDiscipline.name}
                    </span>
                    <span className="text-xs text-neutral-400 dark:text-[#666672]">·</span>
                    <span className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                      {activeDiscipline.description}
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-neutral-600 dark:text-[#9A9AA6]">
                    {discProgress.completed}/{discProgress.total} completed ({discProgress.percent}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-[#232329] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${discProgress.percent}%`,
                      backgroundColor: activeDiscipline.accentColor,
                    }}
                  />
                </div>
              </div>

              {/* Active Lesson Breadcrumb Back to Course Overview */}
              {activeLesson && (
                <button
                  type="button"
                  onClick={() =>
                    enterLearningSpace({
                      disciplineId: activeItem.disciplineId,
                      itemId: activeItem.id,
                      lessonId: null,
                      viewMode: 'reader',
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to {activeItem.title} Overview</span>
                </button>
              )}

              {/* Article / Lesson Header */}
              <header className="space-y-3 pb-4 border-b border-neutral-200 dark:border-[#27272E]">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className="w-12 h-12 rounded-2xl border border-neutral-200 dark:border-[#27272E] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${activeDiscipline.accentColor}1A` }}
                    >
                      <FluentEmoji emoji={activeLesson?.icon || activeItem.icon} size={28} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono uppercase tracking-wider text-neutral-400 dark:text-[#9A9AA6]">
                        <span style={{ color: activeDiscipline.accentColor }} className="font-semibold">
                          {activeLesson
                            ? 'Course Lesson'
                            : activeItem.kind === 'course'
                            ? 'Official Course'
                            : 'Official Wiki Article'}
                        </span>
                        {activeItem.difficulty && <span>· {activeItem.difficulty}</span>}
                        {activeLesson && (
                          <span className="inline-flex items-center gap-1">
                            · <Clock className="w-3 h-3" /> {activeLesson.estimatedMinutes} min
                          </span>
                        )}
                      </div>
                      <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-[#ECECEF] tracking-tight leading-tight">
                        {activeLesson ? activeLesson.title : activeItem.title}
                      </h1>
                      <p className="text-sm text-neutral-500 dark:text-[#9A9AA6]">
                        {activeLesson ? activeLesson.summary : activeItem.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Completion Checkbox Button */}
                  {(() => {
                    const targetId = activeLesson ? activeLesson.id : activeItem.id;
                    const showDirectComplete = Boolean(activeLesson) || activeItem.kind === 'wiki';
                    if (!showDirectComplete) return null;
                    const done = completedSet.has(targetId);
                    return (
                      <button
                        type="button"
                        onClick={() => toggleCompletion(targetId)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium shrink-0 transition-colors ${
                          done
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-neutral-400" />
                        )}
                        <span>{done ? 'Completed' : 'Mark Complete'}</span>
                      </button>
                    );
                  })()}
                </div>

                {/* Tags & Author Metadata */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-neutral-400 dark:text-[#9A9AA6]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeItem.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-[#1C1C20] border border-neutral-200/70 dark:border-[#27272E] font-mono text-[11px]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <span>Curated by {activeItem.author}</span>
                </div>
              </header>

              {/* Main Editorial Markdown Body */}
              <article className="py-1">
                {renderAcademicMarkdown(
                  activeLesson ? activeLesson.markdownContent : activeItem.markdownContent
                )}
              </article>

              {/* Course Lesson List (when viewing Course Overview) */}
              {!activeLesson && activeItem.lessons && activeItem.lessons.length > 0 && (
                <section className="space-y-3 pt-4 border-t border-neutral-200 dark:border-[#27272E]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[var(--accent)]" />
                      <span>Course Lessons ({activeItem.lessons.length})</span>
                    </h2>
                  </div>

                  <div className="space-y-2">
                    {activeItem.lessons.map((lesson, idx) => {
                      const done = completedSet.has(lesson.id);
                      return (
                        <div
                          key={lesson.id}
                          className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/60 dark:bg-[#151518] p-3.5 flex items-center justify-between gap-3 hover:border-neutral-300 dark:hover:border-[#3A3A46] transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              enterLearningSpace({
                                disciplineId: activeItem.disciplineId,
                                itemId: activeItem.id,
                                lessonId: lesson.id,
                                viewMode: 'reader',
                              })
                            }
                            className="flex items-start gap-3 text-left min-w-0 flex-1"
                          >
                            <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] flex items-center justify-center shrink-0">
                              <FluentEmoji emoji={lesson.icon} size={18} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-2">
                                <span className="font-mono text-neutral-400">0{idx + 1}</span>
                                <span className="truncate">{lesson.title}</span>
                              </div>
                              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5 line-clamp-1">
                                {lesson.summary}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-mono text-neutral-400 hidden sm:inline">
                              {lesson.estimatedMinutes}m
                            </span>
                            <button
                              type="button"
                              aria-label={done ? `Mark ${lesson.title} incomplete` : `Mark ${lesson.title} complete`}
                              onClick={() => toggleCompletion(lesson.id)}
                              className="p-1.5 rounded-lg hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                            >
                              {done ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                              ) : (
                                <Circle className="w-4 h-4 text-neutral-400" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                enterLearningSpace({
                                  disciplineId: activeItem.disciplineId,
                                  itemId: activeItem.id,
                                  lessonId: lesson.id,
                                  viewMode: 'reader',
                                })
                              }
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                            >
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Connected WikiGraph Nodes */}
              {connectedArticles.length > 0 && (
                <section className="space-y-2.5 pt-4 border-t border-neutral-200 dark:border-[#27272E]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-[#9A9AA6] flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Connected Concepts in WikiGraph</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => enterLearningSpace({ viewMode: 'wikigraph' })}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      <Network className="w-3.5 h-3.5" />
                      <span>Explore Graph</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {connectedArticles.map((linked) => (
                      <button
                        key={linked.id}
                        type="button"
                        onClick={() =>
                          enterLearningSpace({
                            disciplineId: linked.disciplineId,
                            itemId: linked.id,
                            lessonId: null,
                            viewMode: 'reader',
                          })
                        }
                        className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] hover:border-[var(--accent)] text-left flex items-center gap-2.5 transition-colors"
                      >
                        <FluentEmoji emoji={linked.icon} size={20} />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                            {linked.title}
                          </div>
                          <div className="text-[11px] text-neutral-400 dark:text-[#9A9AA6] truncate">
                            {linked.subtitle}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Bottom Contributor Proposal Callout */}
              <div className="p-4 rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    Spot an improvement or want to adapt this curriculum?
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                    Submit a citation-backed proposal (up to 50,000 characters) directly to the Notion Review Inbox &amp; local queue.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openProposalFor(activeItem)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-white shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Propose Update</span>
                </button>
              </div>

              {/* Discord-style Learner Discussion & Comment Thread */}
              <LearningCommentThread
                threadKey={activeLesson ? activeLesson.id : activeItem.id}
                titleLabel={activeLesson ? activeLesson.title : activeItem.title}
              />
            </div>
          </div>
        ) : null}

        {/* Collapsible Right Drawer: My Proposals / Review Queue */}
        {queueDrawerOpen && (
          <aside className="w-[360px] max-w-[90vw] shrink-0 h-full border-l border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] flex flex-col min-h-0 z-30 shadow-xl">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Inbox className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  My Proposals / Review Queue ({learning.proposals.length})
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Configure Notion Bridge API"
                  onClick={() => openSettingsTab('notion')}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  <Sliders className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Close proposals queue"
                  onClick={() => setQueueDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {learning.proposals.length === 0 ? (
                <div className="py-12 text-center text-xs text-neutral-400 dark:text-[#9A9AA6]">
                  No proposals submitted yet.
                </div>
              ) : (
                learning.proposals.map((prop) => {
                  const disc = learning.disciplines.find((d) => d.id === prop.disciplineId);
                  return (
                    <div
                      key={prop.id}
                      className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-[#9A9AA6]">
                          {disc?.name || prop.disciplineId}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            prop.status === 'Synced to Notion'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : prop.status === 'Pending Review'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          }`}
                        >
                          {prop.status}
                        </span>
                      </div>

                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
                        {prop.targetTitle}
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] line-clamp-3">
                        {prop.bodyMarkdown}
                      </p>

                      <div className="text-[11px] text-neutral-400 dark:text-[#9A9AA6] flex items-center justify-between pt-1">
                        <span>{prop.sources.length} source{prop.sources.length === 1 ? '' : 's'} cited</span>
                        <span className="font-mono">{prop.bodyMarkdown.length.toLocaleString()} chars</span>
                      </div>

                      <div className="flex items-center gap-1.5 pt-2 border-t border-neutral-200/70 dark:border-[#27272E]">
                        <button
                          type="button"
                          onClick={() => handleCopyProposalMarkdown(prop)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-[11px] font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy Markdown</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportProposalJson(prop)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-[11px] font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                        >
                          <FileJson className="w-3 h-3" />
                          <Download className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Course & Wiki Proposal Submission Modal */}
      <LearningProposalModal
        open={proposalModalOpen}
        onClose={() => setProposalModalOpen(false)}
        disciplines={learning.disciplines}
        targetArticle={proposalTarget}
        targetLessonTitle={activeLesson?.title || null}
        authorName={currentUser?.displayName || 'Workspace Contributor'}
        onSubmitted={handleProposalSubmitted}
      />
    </div>
  );
};
