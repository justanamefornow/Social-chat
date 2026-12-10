import React from 'react';
import { Check, CheckCircle2, Vote } from 'lucide-react';
import { ForumPoll } from '../../types/workspace';
import { computePollSummary } from '../../engine/forum';

interface DeliberativePollCardProps {
  poll: ForumPoll;
  currentUserId: string;
  onVote: (optionId: string) => void;
  compact?: boolean;
}

export const DeliberativePollCard: React.FC<DeliberativePollCardProps> = ({
  poll,
  currentUserId,
  onVote,
  compact = false,
}) => {
  const summary = computePollSummary(poll);

  return (
    <div
      className={`rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/75 dark:bg-[#111113] ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Vote className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
              {poll.question}
            </div>
            <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5 font-mono tabular-nums">
              Single choice · {summary.totalVotes}{' '}
              {summary.totalVotes === 1 ? 'vote' : 'votes'}
            </div>
          </div>
        </div>

        <span
          className={`text-[11px] font-mono tabular-nums shrink-0 inline-flex items-center gap-1 ${
            summary.quorumReached
              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
              : 'text-neutral-500 dark:text-[#9A9AA6]'
          }`}
        >
          {summary.quorumReached && <CheckCircle2 className="w-3.5 h-3.5" />}
          <span>
            {summary.totalVotes}/{summary.quorum} quorum
          </span>
        </span>
      </div>

      {/* Interactive Voting Bars */}
      <div className="space-y-1.5">
        {summary.options.map((opt) => {
          const voted = opt.votes.includes(currentUserId);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onVote(opt.id);
              }}
              className={`relative w-full text-left overflow-hidden rounded-lg border transition-colors ${
                voted
                  ? 'border-[var(--accent)] bg-white dark:bg-[#191922]'
                  : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] hover:border-neutral-300 dark:hover:border-[#3A3A46]'
              }`}
            >
              {/* Percentage Progress Fill */}
              <div
                className="absolute inset-y-0 left-0 transition-all duration-300"
                style={{
                  width: `${opt.percent}%`,
                  backgroundColor: voted ? 'var(--accent)' : '#64748b',
                  opacity: voted ? 0.2 : 0.12,
                }}
              />

              <div className="relative flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      voted
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-neutral-300 dark:border-[#3E3E4A]'
                    }`}
                  >
                    {voted && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span
                    className={`truncate ${
                      voted
                        ? 'font-semibold text-neutral-900 dark:text-[#ECECEF]'
                        : 'text-neutral-700 dark:text-[#ECECEF]/90'
                    }`}
                  >
                    {opt.label}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-neutral-500 dark:text-[#9A9AA6] shrink-0">
                  {opt.percent}% ({opt.count})
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Quorum Threshold Bar */}
      <div className="pt-1 flex items-center gap-2.5">
        <div className="flex-1 h-1 rounded-full bg-neutral-200 dark:bg-[#232329] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${summary.quorumPercent}%`,
              backgroundColor: summary.quorumReached ? '#10b981' : 'var(--accent)',
            }}
          />
        </div>
        <span className="text-[10px] font-mono text-neutral-400 dark:text-[#666672] shrink-0">
          {summary.quorumReached ? 'Quorum reached' : `${Math.max(0, summary.quorum - summary.totalVotes)} needed`}
        </span>
      </div>
    </div>
  );
};
