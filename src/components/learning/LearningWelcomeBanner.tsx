import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Send,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  LEARNING_SUBJECT_CATALOG,
  addLearningComment,
} from '../../engine/learning';

interface LearningWelcomeBannerProps {
  activeThreadKey: string;
}

export const LearningWelcomeBanner: React.FC<LearningWelcomeBannerProps> = ({
  activeThreadKey,
}) => {
  const { state, updateSocial, enterLearningSpace, showToast } = useWorkspace();
  const social = state.social;
  const learning = social?.learning;
  const currentUser = social ? social.users[social.currentUserId] : null;

  const [introDraft, setIntroDraft] = useState(learning?.learnerIntro || '');
  const [syncToBio, setSyncToBio] = useState(true);
  const [postToThread, setPostToThread] = useState(false);

  if (!social || !learning || !currentUser) return null;

  const isCollapsed = Boolean(learning.welcomeBannerCollapsed);
  const selectedSubjects = learning.selectedSubjects || currentUser.studyInterests || [];

  const toggleCollapsed = () => {
    updateSocial(
      (s) => ({
        ...s,
        learning: {
          ...s.learning,
          welcomeBannerCollapsed: !s.learning.welcomeBannerCollapsed,
        },
      }),
      false
    );
  };

  const toggleSubject = (subjectId: string) => {
    updateSocial((s) => {
      const u = s.users[s.currentUserId];
      const currentSubjects = s.learning.selectedSubjects || u?.studyInterests || [];
      const exists = currentSubjects.includes(subjectId);
      const nextSubjects = exists
        ? currentSubjects.filter((id) => id !== subjectId)
        : [...currentSubjects, subjectId];
      return {
        ...s,
        learning: {
          ...s.learning,
          selectedSubjects: nextSubjects,
        },
        users: u
          ? {
              ...s.users,
              [s.currentUserId]: {
                ...u,
                studyInterests: nextSubjects,
              },
            }
          : s.users,
      };
    });
  };

  const handleSaveIntro = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = introDraft.trim();
    if (!trimmed) return;

    updateSocial((s) => {
      const u = s.users[s.currentUserId];
      const nextUsers =
        syncToBio && u
          ? {
              ...s.users,
              [s.currentUserId]: {
                ...u,
                bio: trimmed,
              },
            }
          : s.users;

      const existingComments = s.learning.comments?.[activeThreadKey] || [];
      const nextComments = postToThread
        ? {
            ...(s.learning.comments || {}),
            [activeThreadKey]: addLearningComment(
              existingComments,
              null,
              s.currentUserId,
              `Study intro: ${trimmed}`
            ),
          }
        : s.learning.comments;

      return {
        ...s,
        users: nextUsers,
        learning: {
          ...s.learning,
          learnerIntro: trimmed,
          comments: nextComments,
        },
      };
    });

    showToast(
      postToThread
        ? 'Saved study intro to profile & discussion'
        : syncToBio
        ? 'Saved study intro & updated profile bio'
        : 'Saved study intro'
    );
  };

  return (
    <section
      aria-label="Official Learning Welcome and Study Interests"
      data-testid="learning-welcome-banner"
      className="shrink-0 border-b border-neutral-200 dark:border-[#27272E] bg-[#F7F7F5] dark:bg-[#151518]"
    >
      {/* Sleek Single-Line Toggle Strip */}
      <div className="px-5 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="text-xs font-semibold tracking-tight text-neutral-900 dark:text-[#ECECEF] whitespace-nowrap">
            Folio Academy
          </span>
          <span className="text-neutral-300 dark:text-[#27272E] hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate hidden sm:inline">
            {selectedSubjects.length > 0
              ? `${selectedSubjects.length} study ${selectedSubjects.length === 1 ? 'focus' : 'focuses'} active · 6 disciplines · 3D WikiGraph`
              : 'Six structured disciplines, interactive 3D WikiGraph & citation proposals'}
          </span>
        </div>

        <button
          type="button"
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Expand welcome banner' : 'Collapse welcome banner'}
          onClick={toggleCollapsed}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] hover:border-[var(--accent)] text-[11px] font-medium text-neutral-700 dark:text-[#ECECEF] transition-colors shrink-0 whitespace-nowrap"
        >
          <span>{isCollapsed ? 'Personalize' : 'Collapse'}</span>
          {isCollapsed ? (
            <ChevronDown className="w-3 h-3 text-neutral-400" />
          ) : (
            <ChevronUp className="w-3 h-3 text-neutral-400" />
          )}
        </button>
      </div>

      {/* Compact Editorial Onboarding Grid */}
      {!isCollapsed && (
        <div className="px-5 pb-3 pt-0.5 grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-3 items-stretch">
          {/* Left: Compact Study Intro */}
          <form
            onSubmit={handleSaveIntro}
            className="rounded-xl border border-neutral-200/80 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] px-3.5 py-2.5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="learning-intro-input"
                className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-[#9A9AA6]"
              >
                Study Goal &amp; Intro
              </label>
              {learning.learnerIntro && (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  <span>Saved</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                id="learning-intro-input"
                type="text"
                value={introDraft}
                onChange={(e) => setIntroDraft(e.target.value)}
                placeholder="Share a short study focus (e.g. Epistemology & Systems Theory)..."
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-xs text-neutral-900 dark:text-[#ECECEF] placeholder-neutral-400 dark:placeholder-[#666672] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={!introDraft.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Send className="w-3 h-3" />
                <span>Save</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={syncToBio}
                  onChange={(e) => setSyncToBio(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>Sync to profile bio</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={postToThread}
                  onChange={(e) => setPostToThread(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>Post to discussion</span>
              </label>
            </div>
          </form>

          {/* Right: Compact Study Interests Selector */}
          <div className="rounded-xl border border-neutral-200/80 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] px-3.5 py-2.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-[#9A9AA6]">
                Priority Study Interests
              </span>
              <button
                type="button"
                onClick={() => enterLearningSpace({ viewMode: 'wikigraph' })}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                <Compass className="w-3 h-3" />
                <span>Open 3D WikiGraph</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Study interest subjects">
              {LEARNING_SUBJECT_CATALOG.map((subj) => {
                const active = selectedSubjects.includes(subj.id);
                return (
                  <button
                    key={subj.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSubject(subj.id)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                        : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] text-neutral-600 dark:text-[#9A9AA6] hover:border-neutral-300 dark:hover:border-[#3A3A46] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 text-[var(--accent)]" />}
                    <span>{subj.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
