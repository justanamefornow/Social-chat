import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Eye,
  FileEdit,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  LearningArticle,
  LearningDiscipline,
  LearningDisciplineId,
  LearningProposal,
  LearningProposalType,
  ProposalSource,
} from '../../types/social';
import { PROPOSAL_MAX_CHARS, validateProposalInput } from '../../engine/learning';
import { loadNotionBridgeConfig, submitProposalToNotion } from '../../utils/notionBridge';
import { uid } from '../../utils/id';
import { FluentEmoji } from '../FluentEmoji';

interface LearningProposalModalProps {
  open: boolean;
  onClose: () => void;
  disciplines: LearningDiscipline[];
  targetArticle?: LearningArticle | null;
  targetLessonTitle?: string | null;
  authorName: string;
  onSubmitted: (proposal: LearningProposal, toastMessage: string) => void;
}

function renderPreviewMarkdown(md: string): React.ReactNode {
  const lines = md.split('\n');
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-neutral-800 dark:text-[#ECECEF]">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h4 key={i} className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] pt-1">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={i} className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF] pt-2">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h2 key={i} className="text-lg font-bold text-neutral-900 dark:text-[#ECECEF] pt-2">
              {line.slice(2)}
            </h2>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={i}
              className="pl-3 border-l-2 border-[var(--accent)] text-neutral-600 dark:text-[#9A9AA6] italic"
            >
              {line.slice(2)}
            </blockquote>
          );
        }
        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-2">
              <span className="text-[var(--accent)] mt-0.5">•</span>
              <span>{line.replace(/^[-*]\s+/, '')}</span>
            </div>
          );
        }
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

export const LearningProposalModal: React.FC<LearningProposalModalProps> = ({
  open,
  onClose,
  disciplines,
  targetArticle,
  targetLessonTitle,
  authorName,
  onSubmitted,
}) => {
  const [proposalType, setProposalType] = useState<LearningProposalType>('update_existing');
  const [disciplineId, setDisciplineId] = useState<LearningDisciplineId>('philosophy');
  const [targetTitle, setTargetTitle] = useState('');
  const [bodyMarkdown, setBodyMarkdown] = useState('');
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [sources, setSources] = useState<ProposalSource[]>([
    { id: uid('src'), title: '', reference: '', note: '' },
  ]);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    setEditorMode('write');
    if (targetArticle) {
      setProposalType('update_existing');
      setDisciplineId(targetArticle.disciplineId);
      setTargetTitle(
        targetLessonTitle
          ? `${targetArticle.title} — ${targetLessonTitle}`
          : targetArticle.title
      );
      setBodyMarkdown(
        `## Proposed Revision / Adaptation\n\nSummarize the factual updates, additional nuance, or curriculum adaptations for **${targetArticle.title}**...\n\n### Detailed Content\n`
      );
    } else {
      setProposalType('new_course_article');
      setDisciplineId(disciplines[0]?.id || 'philosophy');
      setTargetTitle('');
      setBodyMarkdown('');
    }
    setSources([{ id: uid('src'), title: '', reference: '', note: '' }]);
  }, [open, targetArticle, targetLessonTitle, disciplines]);

  if (!open) return null;

  const notionCfg = loadNotionBridgeConfig();
  const hasNotionConfigured = Boolean(
    notionCfg.apiKey.trim() && notionCfg.proposalsDatabaseId.trim()
  );

  const addSourceRow = () => {
    setSources((prev) => [...prev, { id: uid('src'), title: '', reference: '', note: '' }]);
  };

  const updateSourceRow = (id: string, field: keyof ProposalSource, value: string) => {
    setSources((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
  };

  const removeSourceRow = (id: string) => {
    setSources((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== id) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSources = sources.filter((s) => s.title.trim() || s.reference.trim());
    const validation = validateProposalInput({
      proposalType,
      targetTitle,
      bodyMarkdown,
      sources: cleanSources,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors([]);
    setSubmitting(true);

    const disciplineName =
      disciplines.find((d) => d.id === disciplineId)?.name || disciplineId;

    const baseProposal: LearningProposal = {
      id: uid('prop'),
      proposalType,
      disciplineId,
      targetItemId: proposalType === 'new_course_article' ? undefined : targetArticle?.id,
      targetTitle: targetTitle.trim(),
      authorName,
      bodyMarkdown: bodyMarkdown.trim(),
      sources: cleanSources.map((s) => ({
        ...s,
        title: s.title.trim(),
        reference: s.reference.trim(),
        note: s.note.trim(),
      })),
      status: hasNotionConfigured ? 'Pending Review' : 'Local Queue Only',
      createdAt: new Date().toISOString(),
    };

    const notionResult = await submitProposalToNotion(notionCfg, baseProposal, disciplineName);
    const finalProposal: LearningProposal = {
      ...baseProposal,
      status: notionResult.ok
        ? 'Synced to Notion'
        : hasNotionConfigured
        ? 'Pending Review'
        : 'Local Queue Only',
      notionPageId: notionResult.notionPageId,
      notionSyncMessage: notionResult.message,
    };

    setSubmitting(false);
    onSubmitted(finalProposal, notionResult.message);
    onClose();
  };

  const charCount = bodyMarkdown.length;
  const charPercent = Math.min(100, Math.round((charCount / PROPOSAL_MAX_CHARS) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Course and Wiki Proposal Submission"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FluentEmoji emoji="📝" size={22} />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                Propose Course Update or New Wiki Entry
              </h2>
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                {hasNotionConfigured
                  ? 'Connected to Notion Proposals Inbox + saved to local Review Queue'
                  : 'Saves to local Review Queue (configure Notion Bridge in Settings for live API sync)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close proposal modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 min-h-0">
          {/* Proposal Type Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-600 dark:text-[#9A9AA6]">
              Proposal Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {([
                {
                  id: 'update_existing' as const,
                  label: 'Update Existing Page',
                  desc: 'Refine facts, clarity, or citations',
                },
                {
                  id: 'adapt_section' as const,
                  label: 'Adapt / Expand Section',
                  desc: 'Add case studies, exercises, or lessons',
                },
                {
                  id: 'new_course_article' as const,
                  label: 'Propose New Course / Article',
                  desc: 'Draft a brand-new curriculum entry',
                },
              ]).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProposalType(opt.id)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    proposalType === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] hover:border-neutral-300 dark:hover:border-[#3A3A46]'
                  }`}
                >
                  <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Target Discipline & Title */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 dark:text-[#9A9AA6] mb-1">
                Target Discipline
              </label>
              <select
                aria-label="Target Discipline"
                value={disciplineId}
                onChange={(e) => setDisciplineId(e.target.value as LearningDisciplineId)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs font-medium text-neutral-900 dark:text-[#ECECEF]"
              >
                {disciplines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-neutral-600 dark:text-[#9A9AA6] mb-1">
                Proposal Title / Target Page
              </label>
              <input
                type="text"
                value={targetTitle}
                onChange={(e) => setTargetTitle(e.target.value)}
                placeholder="e.g., Foundations of Epistemology — Add Empirical Replication Section"
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>
          </div>

          {/* Spacious 50,000-Char Long-Form Markdown Editor */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-neutral-600 dark:text-[#9A9AA6]">
                Long-Form Curriculum Proposal (Markdown · up to 50,000 characters)
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
                  {charCount.toLocaleString()} / {PROPOSAL_MAX_CHARS.toLocaleString()} chars ({charPercent}%)
                </span>
                <div className="inline-flex rounded-lg border border-neutral-200 dark:border-[#27272E] p-0.5 bg-neutral-100 dark:bg-[#111113]">
                  <button
                    type="button"
                    onClick={() => setEditorMode('write')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                      editorMode === 'write'
                        ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF]'
                        : 'text-neutral-500 dark:text-[#9A9AA6]'
                    }`}
                  >
                    <FileEdit className="w-3 h-3" />
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                      editorMode === 'preview'
                        ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF]'
                        : 'text-neutral-500 dark:text-[#9A9AA6]'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    Preview
                  </button>
                </div>
              </div>
            </div>

            {editorMode === 'write' ? (
              <textarea
                rows={10}
                maxLength={PROPOSAL_MAX_CHARS}
                value={bodyMarkdown}
                onChange={(e) => setBodyMarkdown(e.target.value)}
                placeholder="Write your full academic revision, lesson plan, or wiki adaptation using Markdown (# Headings, **bold**, > callouts, bullet lists)..."
                className="w-full p-4 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-sm font-mono leading-relaxed text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-y min-h-[220px]"
              />
            ) : (
              <div className="w-full p-5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] min-h-[220px] max-h-[360px] overflow-y-auto">
                {bodyMarkdown.trim() ? (
                  renderPreviewMarkdown(bodyMarkdown)
                ) : (
                  <p className="text-xs text-neutral-400 italic">Nothing drafted yet.</p>
                )}
              </div>
            )}
          </div>

          {/* Required Sources & Citations Section */}
          <div className="space-y-2.5 pt-2 border-t border-neutral-200 dark:border-[#27272E]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <BookMarked className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Required Sources &amp; Citations
                </span>
                <span className="text-[11px] text-rose-500 font-medium">* Required (min 1)</span>
              </div>
              <button
                type="button"
                onClick={addSourceRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Source</span>
              </button>
            </div>

            <div className="space-y-2">
              {sources.map((src, index) => (
                <div
                  key={src.id}
                  className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    aria-label={`Source ${index + 1} Title`}
                    value={src.title}
                    onChange={(e) => updateSourceRow(src.id, 'title', e.target.value)}
                    placeholder="Source Title (e.g., Stanford Encyclopedia of Philosophy)"
                    className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs text-neutral-900 dark:text-[#ECECEF]"
                  />
                  <input
                    type="text"
                    aria-label={`Source ${index + 1} URL, Book, or DOI`}
                    value={src.reference}
                    onChange={(e) => updateSourceRow(src.id, 'reference', e.target.value)}
                    placeholder="URL, Book ISBN, or DOI"
                    className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs font-mono text-neutral-900 dark:text-[#ECECEF]"
                  />
                  <input
                    type="text"
                    aria-label={`Source ${index + 1} Note`}
                    value={src.note}
                    onChange={(e) => updateSourceRow(src.id, 'note', e.target.value)}
                    placeholder="Relevance note (optional)"
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs text-neutral-900 dark:text-[#ECECEF]"
                  />
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      aria-label={`Remove source ${index + 1}`}
                      disabled={sources.length === 1}
                      onClick={() => removeSourceRow(src.id)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-500 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Validation Errors */}
          {errors.length > 0 && (
            <div
              role="alert"
              className="p-3 rounded-xl border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 space-y-1"
            >
              {errors.map((err, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{err}</span>
                </div>
              ))}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-neutral-200 dark:border-[#27272E] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-[#9A9AA6]">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Always saved to your offline Review Queue with 1-click Markdown/JSON export.</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-white shadow-sm hover:opacity-95 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Submitting...' : 'Submit Proposal'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
