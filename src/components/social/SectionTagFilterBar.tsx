import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Globe,
  LayoutGrid,
  MapPin,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  JobExperienceLevel,
  LearnerProfileMetrics,
  LearningDepthPreference,
  LearningFormatPreference,
  LearningPaceStyle,
  LearningSessionLength,
} from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  DEFAULT_LEARNER_METRICS,
  SUGGESTED_LEARNING_TAGS,
  addLearningTag,
  autofillLearnerMetricsFromAge,
  filterSuggestedLearningTags,
  normalizeLearningTag,
  removeLearningTag,
} from '../../engine/learning';
import {
  SUGGESTED_JOB_TAGS,
  addJobTag,
  filterSuggestedJobTags,
  normalizeJobTag,
  removeJobTag,
} from '../../engine/communityHubs';
import {
  addNetworkOption,
  filterSuggestedOptions,
  normalizeNetworkOption,
  removeNetworkOption,
} from '../../engine/networking';
import {
  createSeededNetworkingState,
  NETWORK_AREAS,
  SUGGESTED_NETWORK_OPTIONS,
} from '../../data/networkingSeedData';
import {
  ALL_EXPERIENCE_LEVELS,
  createSeededJobsHub,
} from '../../data/communityHubsSeedData';

type FilterSection = 'learning' | 'jobs' | 'network';

function toSlug(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const DEPTH_OPTIONS: { id: LearningDepthPreference; label: string; hint: string }[] = [
  { id: 'any', label: 'All Levels', hint: 'Balanced mix across every level' },
  { id: 'Foundational', label: 'Beginner', hint: 'Everyday language & first steps' },
  { id: 'Intermediate', label: 'Practical', hint: 'Applied frameworks & trade-offs' },
  { id: 'Advanced', label: 'Deep Dive', hint: 'Technical depth & primary theory' },
];

const SESSION_OPTIONS: { id: LearningSessionLength; label: string }[] = [
  { id: 'any', label: 'Any Length' },
  { id: 'quick', label: '5–15 min' },
  { id: 'focused', label: '15–25 min' },
  { id: 'deep', label: '25+ min' },
];

const FORMAT_OPTIONS: { id: LearningFormatPreference; label: string }[] = [
  { id: 'all', label: 'All Formats' },
  { id: 'course', label: 'Courses' },
  { id: 'wiki', label: 'Wiki Guides' },
];

const PACE_OPTIONS: { id: LearningPaceStyle; label: string }[] = [
  { id: 'plain', label: 'Plain Language' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'academic', label: 'Academic' },
];

const DISTANCE_OPTIONS: { label: string; value: number | null }[] = [
  { label: '5 km', value: 5 },
  { label: '15 km', value: 15 },
  { label: '25 km', value: 25 },
  { label: 'Any dist.', value: null },
];

export const SectionTagFilterBar: React.FC = () => {
  const { state, updateSocial, enterDmSpace, showToast } = useWorkspace();
  const social = state.social;

  const [inputValue, setInputValue] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [metricsOpen, setMetricsOpen] = useState(false);
  const [ageDraft, setAgeDraft] = useState('');

  const inputWrapRef = useRef<HTMLDivElement>(null);
  const metricsWrapRef = useRef<HTMLDivElement>(null);

  const activeSection: FilterSection | null = useMemo(() => {
    if (!social || social.profileFullPage) return null;
    if (social.activeSpace === 'learning') return 'learning';
    if (social.activeSpace === 'dm' && social.dmSubView === 'jobs') return 'jobs';
    if (
      social.activeSpace === 'dm' &&
      (social.dmSubView === 'network' || social.dmSubView === 'random')
    ) {
      return 'network';
    }
    return null;
  }, [social]);

  // Reset transient inputs when switching between sections
  useEffect(() => {
    setInputValue('');
    setDropdownOpen(false);
    setMetricsOpen(false);
  }, [activeSection]);

  // Keep age input draft synchronized with persisted learner metrics
  const learningAge = social?.learning?.learnerMetrics?.age ?? null;
  useEffect(() => {
    setAgeDraft(learningAge !== null && learningAge !== undefined ? String(learningAge) : '');
  }, [learningAge]);

  // Close popovers on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (inputWrapRef.current && !inputWrapRef.current.contains(target)) {
        setDropdownOpen(false);
      }
      if (metricsWrapRef.current && !metricsWrapRef.current.contains(target)) {
        setMetricsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  if (!social || !activeSection) return null;

  // --- Resolve current section state & handlers ---
  const learning = social.learning;
  const learnerMetrics: LearnerProfileMetrics = {
    ...DEFAULT_LEARNER_METRICS,
    ...(learning.learnerMetrics || {}),
  };

  const jobsHub = social.jobsHub || createSeededJobsHub();
  const jobPrefs = jobsHub.preferences || createSeededJobsHub().preferences!;

  const net = social.networking || createSeededNetworkingState();

  const selectedTags: string[] =
    activeSection === 'learning'
      ? learning.selectedSubjects || []
      : activeSection === 'jobs'
      ? jobsHub.selectedTags || []
      : net.savedOptions || [];

  const suggestedTags: string[] =
    activeSection === 'learning'
      ? filterSuggestedLearningTags(SUGGESTED_LEARNING_TAGS, selectedTags, inputValue)
      : activeSection === 'jobs'
      ? filterSuggestedJobTags(SUGGESTED_JOB_TAGS, selectedTags, inputValue)
      : filterSuggestedOptions(SUGGESTED_NETWORK_OPTIONS, selectedTags, inputValue);

  const normalizedDraft =
    activeSection === 'learning'
      ? normalizeLearningTag(inputValue)
      : activeSection === 'jobs'
      ? normalizeJobTag(inputValue)
      : normalizeNetworkOption(inputValue);

  const canAddCustom =
    normalizedDraft.length > 0 &&
    !selectedTags.some((t) => t.trim().toLowerCase() === normalizedDraft);

  const handleAddTag = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    if (activeSection === 'learning') {
      updateSocial(
        (s) => {
          const nextTags = addLearningTag(s.learning.selectedSubjects || [], trimmed);
          const me = s.users[s.currentUserId];
          return {
            ...s,
            learning: {
              ...s.learning,
              selectedSubjects: nextTags,
            },
            users: me
              ? {
                  ...s.users,
                  [s.currentUserId]: { ...me, studyInterests: nextTags },
                }
              : s.users,
          };
        },
        false
      );
    } else if (activeSection === 'jobs') {
      updateSocial(
        (s) => {
          const prev = s.jobsHub || createSeededJobsHub();
          return {
            ...s,
            jobsHub: {
              ...prev,
              selectedTags: addJobTag(prev.selectedTags || [], trimmed),
            },
          };
        },
        false
      );
    } else {
      updateSocial(
        (s) => {
          const prev = s.networking || createSeededNetworkingState();
          return {
            ...s,
            networking: {
              ...prev,
              savedOptions: addNetworkOption(prev.savedOptions, trimmed),
            },
          };
        },
        false
      );
    }

    setInputValue('');
    setDropdownOpen(false);
  };

  const handleRemoveTag = (tag: string) => {
    if (activeSection === 'learning') {
      updateSocial(
        (s) => {
          const nextTags = removeLearningTag(s.learning.selectedSubjects || [], tag);
          const me = s.users[s.currentUserId];
          return {
            ...s,
            learning: {
              ...s.learning,
              selectedSubjects: nextTags,
            },
            users: me
              ? {
                  ...s.users,
                  [s.currentUserId]: { ...me, studyInterests: nextTags },
                }
              : s.users,
          };
        },
        false
      );
    } else if (activeSection === 'jobs') {
      updateSocial(
        (s) => {
          const prev = s.jobsHub || createSeededJobsHub();
          return {
            ...s,
            jobsHub: {
              ...prev,
              selectedTags: removeJobTag(prev.selectedTags || [], tag),
            },
          };
        },
        false
      );
    } else {
      updateSocial(
        (s) => {
          const prev = s.networking || createSeededNetworkingState();
          return {
            ...s,
            networking: {
              ...prev,
              savedOptions: removeNetworkOption(prev.savedOptions, tag),
            },
          };
        },
        false
      );
    }
  };

  const handleClearTags = () => {
    if (activeSection === 'learning') {
      updateSocial(
        (s) => ({
          ...s,
          learning: { ...s.learning, selectedSubjects: [] },
        }),
        false
      );
    } else if (activeSection === 'jobs') {
      updateSocial(
        (s) => ({
          ...s,
          jobsHub: { ...(s.jobsHub || createSeededJobsHub()), selectedTags: [] },
        }),
        false
      );
    } else {
      updateSocial(
        (s) => ({
          ...s,
          networking: { ...(s.networking || createSeededNetworkingState()), savedOptions: [] },
        }),
        false
      );
    }
  };

  const updateLearningMetrics = (updater: (prev: LearnerProfileMetrics) => LearnerProfileMetrics) => {
    updateSocial(
      (s) => ({
        ...s,
        learning: {
          ...s.learning,
          learnerMetrics: updater({
            ...DEFAULT_LEARNER_METRICS,
            ...(s.learning.learnerMetrics || {}),
          }),
        },
      }),
      false
    );
  };

  const handleAgeAutofill = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = ageDraft.trim() ? Number(ageDraft.trim()) : null;
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 5 || parsed > 120)) {
      showToast('Enter an age between 5 and 120, or leave blank');
      return;
    }
    const suggested = autofillLearnerMetricsFromAge(parsed, learnerMetrics);
    updateLearningMetrics(() => suggested);
    showToast(
      parsed
        ? `Suggested starter pace for age ${Math.round(parsed)} — all levels stay open`
        : 'Cleared age autofill — showing all levels equally'
    );
  };

  const toggleJobLevel = (level: JobExperienceLevel) => {
    updateSocial(
      (s) => {
        const prev = s.jobsHub || createSeededJobsHub();
        const curr = prev.preferences?.experienceLevels || [];
        const next = curr.includes(level) ? curr.filter((l) => l !== level) : [...curr, level];
        return {
          ...s,
          jobsHub: {
            ...prev,
            preferences: {
              ...(prev.preferences || createSeededJobsHub().preferences!),
              experienceLevels: next,
            },
          },
        };
      },
      false
    );
  };

  const placeholder =
    activeSection === 'learning'
      ? 'Add topic or interest...'
      : activeSection === 'jobs'
      ? 'Add skill, role, or industry...'
      : 'Add interest or area...';

  const depthSummaryLabel =
    learnerMetrics.depth === 'any'
      ? 'All Levels'
      : learnerMetrics.depth === 'Foundational'
      ? 'Beginner'
      : learnerMetrics.depth === 'Intermediate'
      ? 'Practical'
      : 'Deep Dive';

  const sessionSummaryLabel =
    learnerMetrics.sessionLength === 'any'
      ? 'Any Pace'
      : learnerMetrics.sessionLength === 'quick'
      ? '5–15m'
      : learnerMetrics.sessionLength === 'focused'
      ? '15–25m'
      : '25m+';

  return (
    <div
      data-testid="section-filter-bar"
      data-section={activeSection}
      className="relative z-40 shrink-0 w-full bg-[#F7F7F5] dark:bg-[#131317] border-b border-neutral-200/90 dark:border-[#24242C] px-3 sm:px-4 py-2"
    >
      <div className="flex items-center justify-between gap-2.5 min-h-[32px]">
        {/* UNIFIED LEFT + CENTER: Search/Add Input + Selected Removable Tags (word ×) + Quick Suggestions */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {/* Compact Tag Search / Add Input */}
          <div ref={inputWrapRef} className="relative shrink-0 w-44 sm:w-52">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (canAddCustom) {
                  handleAddTag(inputValue);
                } else if (suggestedTags.length > 0 && inputValue.trim()) {
                  handleAddTag(suggestedTags[0]);
                }
              }}
              className="relative flex items-center"
            >
              <Search className="w-3.5 h-3.5 text-neutral-400 dark:text-[#787886] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                data-testid="section-tag-search"
                value={inputValue}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  setDropdownOpen(true);
                }}
                placeholder={placeholder}
                aria-label={placeholder}
                className="w-full pl-8 pr-7 py-1.5 rounded-lg text-xs bg-white dark:bg-[#1A1A20] border border-neutral-200 dark:border-[#2A2A34] text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672] focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              {canAddCustom ? (
                <button
                  type="submit"
                  data-testid="section-tag-add-btn"
                  title={`Add "${normalizedDraft}"`}
                  aria-label={`Add ${normalizedDraft}`}
                  className="absolute right-1.5 p-0.5 rounded bg-blue-600 text-white hover:bg-blue-500 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                </button>
              ) : inputValue ? (
                <button
                  type="button"
                  aria-label="Clear input"
                  onClick={() => setInputValue('')}
                  className="absolute right-1.5 p-0.5 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF]"
                >
                  <X className="w-3 h-3" />
                </button>
              ) : null}
            </form>

            {/* Quick-Add Suggestions Dropdown when Focused */}
            {dropdownOpen && (canAddCustom || suggestedTags.length > 0) && (
              <div
                data-testid="section-tag-dropdown"
                className="absolute left-0 top-full mt-1.5 w-64 rounded-xl bg-white dark:bg-[#1C1C22] border border-neutral-200 dark:border-[#2E2E38] shadow-xl p-2 z-50 space-y-1.5"
              >
                {canAddCustom && (
                  <button
                    type="button"
                    onClick={() => handleAddTag(inputValue)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600/10 dark:bg-blue-500/18 text-blue-700 dark:text-blue-300 hover:bg-blue-600/15 transition-colors"
                  >
                    <span className="truncate">Add &ldquo;{normalizedDraft}&rdquo;</span>
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}
                {suggestedTags.length > 0 && (
                  <>
                    <div className="px-2 pt-0.5 text-[10px] font-medium uppercase tracking-wider text-neutral-400 dark:text-[#787886]">
                      Suggestions
                    </div>
                    <div className="flex flex-wrap gap-1 px-1 pb-0.5 max-h-40 overflow-y-auto">
                      {suggestedTags.slice(0, 14).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleAddTag(tag)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-neutral-100 dark:bg-[#25252D] text-neutral-700 dark:text-[#C8C8D4] hover:bg-blue-600/12 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                        >
                          <Plus className="w-2.5 h-2.5 opacity-60" />
                          <span>{tag}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Selected Removable Tags (`word ×`) + Inline Quick-Add Chips */}
          <div
            data-testid="section-selected-tags"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 py-0.5"
          >
            {selectedTags.map((tag) => {
              const slug = toSlug(tag);
              return (
                <span
                  key={tag}
                  data-testid={`section-tag-chip-${slug}`}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-md text-xs font-medium bg-blue-600/12 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/25 whitespace-nowrap shrink-0"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    data-testid={`section-tag-remove-${slug}`}
                    aria-label={`Remove ${tag}`}
                    onClick={() => handleRemoveTag(tag)}
                    className="p-0.5 rounded hover:bg-blue-600/20 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            })}

            {selectedTags.length > 1 && (
              <button
                type="button"
                data-testid="section-tags-clear"
                onClick={handleClearTags}
                className="text-[11px] text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] px-1 whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            )}

            {/* Subtle divider between active tags and quick-add suggestions */}
            {suggestedTags.length > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className="h-3.5 w-px bg-neutral-300/80 dark:bg-[#2A2A34] mx-0.5 shrink-0"
                />
                {suggestedTags.slice(0, 4).map((tag) => {
                  const slug = toSlug(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      data-testid={`section-tag-suggest-${slug}`}
                      onClick={() => handleAddTag(tag)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-[#1B1B21] border border-neutral-200/90 dark:border-[#2A2A34] text-neutral-500 dark:text-[#9A9AA6] hover:border-blue-500/50 hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-2.5 h-2.5 opacity-60" />
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* SECTION-SPECIFIC RIGHT CONTROLS CLUSTER */}
        <div className="flex items-center gap-2 shrink-0">
          {/* === LEARNING: LEVEL, AGE AUTOFILL & METRICS POPOVER === */}
          {activeSection === 'learning' && (
            <div ref={metricsWrapRef} className="relative">
              <button
                type="button"
                data-testid="learning-metrics-btn"
                aria-expanded={metricsOpen}
                onClick={() => setMetricsOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  metricsOpen ||
                  learnerMetrics.age ||
                  learnerMetrics.depth !== 'any' ||
                  learnerMetrics.sessionLength !== 'any' ||
                  learnerMetrics.strictFilter
                    ? 'bg-blue-600/12 dark:bg-blue-500/18 border-blue-500/35 text-blue-700 dark:text-blue-300'
                    : 'bg-white dark:bg-[#1B1B21] border-neutral-200 dark:border-[#2A2A34] text-neutral-700 dark:text-[#CFCFD8] hover:border-neutral-300 dark:hover:border-[#3A3A46]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {learnerMetrics.age ? `Age ${learnerMetrics.age} · ` : ''}
                  {depthSummaryLabel} · {sessionSummaryLabel}
                </span>
              </button>

              {metricsOpen && (
                <div
                  data-testid="learning-metrics-popover"
                  className="absolute right-0 top-full mt-2 w-[340px] sm:w-[380px] rounded-xl bg-white dark:bg-[#1A1A20] border border-neutral-200 dark:border-[#2C2C36] shadow-2xl p-4 z-50 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        Learning Pace &amp; Metrics
                      </h3>
                      <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5 leading-snug">
                        Every level stays open. Tune what surfaces first, or enter your age for a
                        gentle starter preset.
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close metrics"
                      onClick={() => setMetricsOpen(false)}
                      className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Optional Age Auto-fill */}
                  <form
                    onSubmit={handleAgeAutofill}
                    className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#131318] border border-neutral-200/80 dark:border-[#25252E] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="learning-age-input"
                        className="text-[11px] font-medium text-neutral-700 dark:text-[#D4D4DE] flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3 h-3 text-blue-500" />
                        <span>Optional Age Auto-fill</span>
                      </label>
                      {learnerMetrics.autofilledFromAge && (
                        <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                          Auto-filled
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="learning-age-input"
                        data-testid="learning-age-input"
                        type="number"
                        min={5}
                        max={120}
                        value={ageDraft}
                        onChange={(e) => setAgeDraft(e.target.value)}
                        placeholder="Optional age (e.g. 15, 24, 42)"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#1B1B22] border border-neutral-200 dark:border-[#2C2C36] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <button
                        type="submit"
                        data-testid="learning-age-autofill-btn"
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        Auto-fill
                      </button>
                    </div>
                  </form>

                  {/* Starting Depth */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
                      Preferred Starting Depth
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {DEPTH_OPTIONS.map((opt) => {
                        const active = learnerMetrics.depth === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`learning-depth-${opt.id.toLowerCase()}`}
                            onClick={() =>
                              updateLearningMetrics((p) => ({
                                ...p,
                                depth: opt.id,
                                autofilledFromAge: false,
                              }))
                            }
                            className={`text-left px-2.5 py-1.5 rounded-lg border transition-colors ${
                              active
                                ? 'bg-blue-600/12 dark:bg-blue-500/20 border-blue-500/40 text-blue-700 dark:text-blue-300'
                                : 'bg-neutral-50 dark:bg-[#141419] border-neutral-200/80 dark:border-[#262630] text-neutral-700 dark:text-[#CFCFD8] hover:border-neutral-300 dark:hover:border-[#3A3A48]'
                            }`}
                          >
                            <div className="text-xs font-medium leading-tight">{opt.label}</div>
                            <div className="text-[10px] opacity-75 truncate mt-0.5">{opt.hint}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Session Length & Format */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
                        Session Length
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {SESSION_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              updateLearningMetrics((p) => ({
                                ...p,
                                sessionLength: opt.id,
                                autofilledFromAge: false,
                              }))
                            }
                            className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                              learnerMetrics.sessionLength === opt.id
                                ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113] border-transparent'
                                : 'bg-white dark:bg-[#141419] border-neutral-200 dark:border-[#262630] text-neutral-600 dark:text-[#9A9AA6]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
                        Format
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {FORMAT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              updateLearningMetrics((p) => ({ ...p, format: opt.id }))
                            }
                            className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                              learnerMetrics.format === opt.id
                                ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113] border-transparent'
                                : 'bg-white dark:bg-[#141419] border-neutral-200 dark:border-[#262630] text-neutral-600 dark:text-[#9A9AA6]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Reading Clarity / Pace */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
                      Reading Style
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {PACE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateLearningMetrics((p) => ({ ...p, paceStyle: opt.id }))
                          }
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                            learnerMetrics.paceStyle === opt.id
                              ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113] border-transparent'
                              : 'bg-white dark:bg-[#141419] border-neutral-200 dark:border-[#262630] text-neutral-600 dark:text-[#9A9AA6]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Inclusive Visibility Toggle */}
                  <div className="pt-2.5 border-t border-neutral-200 dark:border-[#262630] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-neutral-800 dark:text-[#ECECEF]">
                        {learnerMetrics.strictFilter
                          ? 'Only exact matches'
                          : 'Keep all levels open'}
                      </div>
                      <div className="text-[10.5px] text-neutral-500 dark:text-[#8E8E9B]">
                        {learnerMetrics.strictFilter
                          ? 'Hiding topics outside your chosen metrics.'
                          : 'Prioritizing your fit while keeping every topic reachable.'}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="learning-strict-toggle"
                      aria-pressed={learnerMetrics.strictFilter}
                      onClick={() =>
                        updateLearningMetrics((p) => ({ ...p, strictFilter: !p.strictFilter }))
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                        learnerMetrics.strictFilter
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {learnerMetrics.strictFilter ? 'Strict' : 'Inclusive'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* === JOBS & EMPLOYMENT: LEVEL, REMOTE & HOURS METRICS POPOVER === */}
          {activeSection === 'jobs' && (
            <div ref={metricsWrapRef} className="relative">
              <button
                type="button"
                data-testid="jobs-metrics-btn"
                aria-expanded={metricsOpen}
                onClick={() => setMetricsOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  metricsOpen || jobPrefs.respectPreferencesInDeck
                    ? 'bg-blue-600/12 dark:bg-blue-500/18 border-blue-500/35 text-blue-700 dark:text-blue-300'
                    : 'bg-white dark:bg-[#1B1B21] border-neutral-200 dark:border-[#2A2A34] text-neutral-700 dark:text-[#CFCFD8]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {jobPrefs.experienceLevels.length} levels · {jobPrefs.remoteMode} ·{' '}
                  {jobPrefs.weeklyCapacityHours}h/wk
                </span>
              </button>

              {metricsOpen && (
                <div
                  data-testid="jobs-metrics-popover"
                  className="absolute right-0 top-full mt-2 w-[340px] sm:w-[370px] rounded-xl bg-white dark:bg-[#1A1A20] border border-neutral-200 dark:border-[#2C2C36] shadow-2xl p-4 z-50 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        Role Level &amp; Schedule Metrics
                      </h3>
                      <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                        Refine your match deck by experience level, work mode, and weekly hours.
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close job metrics"
                      onClick={() => setMetricsOpen(false)}
                      className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
                      Experience Levels
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_EXPERIENCE_LEVELS.map((level) => {
                        const active = jobPrefs.experienceLevels.includes(level);
                        return (
                          <button
                            key={level}
                            type="button"
                            onClick={() => toggleJobLevel(level)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                              active
                                ? 'bg-blue-600/12 dark:bg-blue-500/20 border-blue-500/40 text-blue-700 dark:text-blue-300'
                                : 'bg-white dark:bg-[#141419] border-neutral-200 dark:border-[#262630] text-neutral-600 dark:text-[#9A9AA6]'
                            }`}
                          >
                            {active && <Check className="w-3 h-3" />}
                            <span>{level}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
                      Work Mode
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(['Remote', 'Hybrid', 'On-Site', 'Any'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            updateSocial(
                              (s) => {
                                const prev = s.jobsHub || createSeededJobsHub();
                                return {
                                  ...s,
                                  jobsHub: {
                                    ...prev,
                                    preferences: {
                                      ...(prev.preferences || createSeededJobsHub().preferences!),
                                      remoteMode: mode,
                                    },
                                  },
                                };
                              },
                              false
                            )
                          }
                          className={`py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                            jobPrefs.remoteMode === mode
                              ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113] border-transparent'
                              : 'bg-white dark:bg-[#141419] border-neutral-200 dark:border-[#262630] text-neutral-600 dark:text-[#9A9AA6]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-neutral-500 dark:text-[#9A9AA6]">
                        Weekly Capacity
                      </span>
                      <span className="font-mono font-semibold text-neutral-800 dark:text-[#ECECEF]">
                        {jobPrefs.weeklyCapacityHours} hrs/wk
                      </span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={50}
                      step={2}
                      value={jobPrefs.weeklyCapacityHours}
                      onChange={(e) => {
                        const hrs = Number(e.target.value);
                        updateSocial(
                          (s) => {
                            const prev = s.jobsHub || createSeededJobsHub();
                            return {
                              ...s,
                              jobsHub: {
                                ...prev,
                                preferences: {
                                  ...(prev.preferences || createSeededJobsHub().preferences!),
                                  weeklyCapacityHours: hrs,
                                },
                              },
                            };
                          },
                          false
                        );
                      }}
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* === MEET & NETWORK: LOCATION FILTER, AREA, DISTANCE, ONLINE & BLUE RANDOM MATCH === */}
          {activeSection === 'network' && (
            <>
              <button
                type="button"
                data-testid="network-location-toggle"
                aria-pressed={net.locationFilterEnabled}
                onClick={() =>
                  updateSocial(
                    (s) => {
                      const prev = s.networking || createSeededNetworkingState();
                      return {
                        ...s,
                        networking: {
                          ...prev,
                          locationFilterEnabled: !prev.locationFilterEnabled,
                        },
                      };
                    },
                    false
                  )
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  net.locationFilterEnabled
                    ? 'bg-emerald-500/12 dark:bg-emerald-500/18 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-white dark:bg-[#1B1B21] border-neutral-200 dark:border-[#2A2A34] text-neutral-600 dark:text-[#9A9AA6]'
                }`}
              >
                {net.locationFilterEnabled ? (
                  <MapPin className="w-3.5 h-3.5" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>{net.locationFilterEnabled ? 'Nearby: On' : 'Nearby: Off'}</span>
              </button>

              {net.locationFilterEnabled && (
                <>
                  <select
                    aria-label="Filter by neighborhood or area"
                    data-testid="network-area-select"
                    value={net.selectedArea}
                    onChange={(e) =>
                      updateSocial(
                        (s) => {
                          const prev = s.networking || createSeededNetworkingState();
                          return {
                            ...s,
                            networking: { ...prev, selectedArea: e.target.value },
                          };
                        },
                        false
                      )
                    }
                    className="hidden md:block px-2 py-1.5 rounded-lg text-xs bg-white dark:bg-[#1B1B21] border border-neutral-200 dark:border-[#2A2A34] text-neutral-800 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {NETWORK_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Maximum distance"
                    data-testid="network-distance-select"
                    value={net.maxDistanceKm === null ? 'any' : String(net.maxDistanceKm)}
                    onChange={(e) => {
                      const val = e.target.value === 'any' ? null : Number(e.target.value);
                      updateSocial(
                        (s) => {
                          const prev = s.networking || createSeededNetworkingState();
                          return {
                            ...s,
                            networking: { ...prev, maxDistanceKm: val },
                          };
                        },
                        false
                      );
                    }}
                    className="hidden lg:block px-2 py-1.5 rounded-lg text-xs font-mono bg-white dark:bg-[#1B1B21] border border-neutral-200 dark:border-[#2A2A34] text-neutral-800 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {DISTANCE_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.value === null ? 'any' : String(opt.value)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </>
              )}

              <button
                type="button"
                data-testid="network-online-toggle"
                aria-pressed={net.onlineOnly}
                onClick={() =>
                  updateSocial(
                    (s) => {
                      const prev = s.networking || createSeededNetworkingState();
                      return {
                        ...s,
                        networking: { ...prev, onlineOnly: !prev.onlineOnly },
                      };
                    },
                    false
                  )
                }
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  net.onlineOnly
                    ? 'border-blue-500/45 bg-blue-500/12 text-blue-700 dark:text-blue-300'
                    : 'border-neutral-200 dark:border-[#2A2A34] bg-white dark:bg-[#1B1B21] text-neutral-600 dark:text-[#9A9AA6]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    net.onlineOnly ? 'bg-emerald-500' : 'bg-neutral-400'
                  }`}
                />
                <span>Online</span>
              </button>

              {social.dmSubView === 'random' ? (
                <button
                  type="button"
                  data-testid="network-back-to-grid-btn"
                  onClick={() => enterDmSpace(undefined, 'network')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113] transition-colors whitespace-nowrap shrink-0"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>People Grid</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="network-random-match-btn"
                  onClick={() => enterDmSpace(undefined, 'random')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white shadow-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Random Match</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
