import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Landmark,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { PoliticalBallotMeasure, PoliticalScope } from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import { castPoliticalBallotVote, computeBallotResults } from '../../engine/communityHubs';
import { formatRelativeTime } from '../../engine/socialActions';
import { uid } from '../../utils/id';

const SCOPE_LABELS: Record<PoliticalScope, string> = {
  national: 'National / Federal',
  municipal: 'Municipal / Local',
  charter: 'Platform Charter',
  economic: 'Economic & Labor',
};

export const DemocraticVotingView: React.FC = () => {
  const { state, updateSocial, showToast } = useWorkspace();
  const social = state.social;

  const [searchQuery, setSearchQuery] = useState('');
  const [stagedChoice, setStagedChoice] = useState<Record<string, string>>({});
  const [stagedRanks, setStagedRanks] = useState<Record<string, string[]>>({});
  const [expandedBriefs, setExpandedBriefs] = useState<Record<string, boolean>>({});
  const [draftOpen, setDraftOpen] = useState(false);

  // Draft new ballot measure state
  const [draftCode, setDraftCode] = useState('Measure 25-B');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftScope, setDraftScope] = useState<PoliticalScope>('municipal');
  const [draftType, setDraftType] = useState<'referendum' | 'election' | 'ranked'>('referendum');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftPro, setDraftPro] = useState('');
  const [draftCon, setDraftCon] = useState('');
  const [draftFiscal, setDraftFiscal] = useState('');
  const [draftOptions, setDraftOptions] = useState<string[]>([
    'Vote YES — Approve Measure',
    'Vote NO — Reject Measure',
  ]);

  const measures = social?.politicalMeasures || [];
  const scopeFilter = social?.politicalScopeFilter || 'all';

  const filteredMeasures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return measures.filter((m) => {
      if (scopeFilter !== 'all' && m.scope !== scopeFilter) return false;
      if (!q) return true;
      return (
        m.code.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        SCOPE_LABELS[m.scope].toLowerCase().includes(q)
      );
    });
  }, [measures, scopeFilter, searchQuery]);

  if (!social) return null;

  const ballotsCastCount = measures.filter((m) => Boolean(m.receipts?.[social.currentUserId])).length;
  const delegateCandidates = Object.values(social.users).filter((u) => u.id !== social.currentUserId);
  const currentDelegateId = social.politicalDelegates?.[scopeFilter] || '';

  const getRankOrder = (m: PoliticalBallotMeasure): string[] => {
    if (stagedRanks[m.id]) return stagedRanks[m.id];
    if (m.rankedVotes?.[social.currentUserId]) return m.rankedVotes[social.currentUserId];
    return m.options.map((o) => o.id);
  };

  const moveRankItem = (measure: PoliticalBallotMeasure, idx: number, dir: -1 | 1) => {
    const current = [...getRankOrder(measure)];
    const target = idx + dir;
    if (target < 0 || target >= current.length) return;
    const [item] = current.splice(idx, 1);
    current.splice(target, 0, item);
    setStagedRanks((prev) => ({ ...prev, [measure.id]: current }));
  };

  const handleCastBallot = (measure: PoliticalBallotMeasure) => {
    if (measure.ballotType === 'ranked') {
      const order = getRankOrder(measure);
      updateSocial((s) => ({
        ...s,
        politicalMeasures: (s.politicalMeasures || []).map((m) =>
          m.id === measure.id
            ? castPoliticalBallotVote(m, s.currentUserId, { rankedOrder: order })
            : m
        ),
      }));
      showToast(`Ranked ballot recorded for ${measure.code}`);
      return;
    }

    const choice = stagedChoice[measure.id] || computeBallotResults(measure, social.currentUserId).userVotedOptionId;
    if (!choice) return;
    updateSocial((s) => ({
      ...s,
      politicalMeasures: (s.politicalMeasures || []).map((m) =>
        m.id === measure.id
          ? castPoliticalBallotVote(m, s.currentUserId, { optionId: choice })
          : m
      ),
    }));
    showToast(`Official ballot recorded for ${measure.code}`);
  };

  const handleCreateMeasure = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOpts = draftOptions.map((o) => o.trim()).filter(Boolean);
    if (!draftTitle.trim() || cleanOpts.length < 2) return;

    const newMeasure: PoliticalBallotMeasure = {
      id: uid('ballot'),
      code: draftCode.trim() || 'Measure 25-X',
      title: draftTitle.trim(),
      scope: draftScope,
      ballotType: draftType,
      summary: draftSummary.trim() || 'Citizen-drafted ballot measure open for democratic ratification.',
      proBrief: draftPro.trim() || 'Expands direct accountability and transparent public standards.',
      conBrief: draftCon.trim() || 'Requires implementation funding and transitional oversight.',
      fiscalImpact: draftFiscal.trim() || 'Fiscal review pending committee audit',
      quorum: 10,
      closesLabel: 'Open Ballot · Closes in 7 days',
      sponsorId: social.currentUserId,
      createdAt: new Date().toISOString(),
      options: cleanOpts.map((label) => ({
        id: uid('bopt'),
        label,
        votes: [],
      })),
    };

    updateSocial((s) => ({
      ...s,
      politicalMeasures: [newMeasure, ...(s.politicalMeasures || [])],
    }));
    setDraftTitle('');
    setDraftSummary('');
    setDraftPro('');
    setDraftCon('');
    setDraftFiscal('');
    setDraftOpen(false);
    showToast(`Published ${newMeasure.code} to the Democratic Ballot`);
  };

  return (
    <div data-testid="democratic-voting-view" className="space-y-5 pb-16">
      {/* Official Civic Voter Roll & Proxy Delegation Bar */}
      <section className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-neutral-100 dark:bg-[#1E1E26] border border-neutral-200/80 dark:border-[#2D2D38] flex items-center justify-center shrink-0">
            <Landmark className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
              <span>Verified Citizen Voter Roll</span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
            <div className="text-xs text-neutral-500 dark:text-[#9A9AA6] font-mono tabular-nums">
              {ballotsCastCount} of {measures.length} active ballots cast · Direct &amp; Liquid Proxy Enabled
            </div>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <label className="flex items-center gap-2 text-xs text-neutral-500 dark:text-[#9A9AA6]">
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">Delegate Proxy:</span>
            <select
              aria-label="Select liquid democracy proxy delegate"
              value={currentDelegateId}
              onChange={(e) => {
                const delegateId = e.target.value;
                updateSocial((s) => ({
                  ...s,
                  politicalDelegates: {
                    ...(s.politicalDelegates || {}),
                    [scopeFilter]: delegateId,
                  },
                }));
                showToast(
                  delegateId
                    ? `Delegated proxy voting to ${social.users[delegateId]?.displayName}`
                    : 'Switched back to Direct Self-Voting'
                );
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            >
              <option value="">Vote Directly (Self)</option>
              {delegateCandidates.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} (@{u.handle})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            data-testid="draft-measure-btn"
            onClick={() => setDraftOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:opacity-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Draft Measure</span>
          </button>
        </div>
      </section>

      {/* Search & Jurisdiction Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-neutral-200/70 dark:bg-[#18181D] border border-neutral-200/90 dark:border-[#27272E] overflow-x-auto no-scrollbar">
          {([
            { id: 'all', label: 'All Ballots' },
            { id: 'national', label: 'National' },
            { id: 'municipal', label: 'Municipal' },
            { id: 'economic', label: 'Economic' },
            { id: 'charter', label: 'Charter' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                updateSocial((s) => ({ ...s, politicalScopeFilter: tab.id }), false)
              }
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                scopeFilter === tab.id
                  ? 'bg-white dark:bg-[#23232C] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search political measures"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bills & referendums..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#18181D] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>
      </div>

      {/* Official Ballot Measure Cards */}
      {filteredMeasures.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-10 text-center space-y-2">
          <Scale className="w-7 h-7 mx-auto text-neutral-400" />
          <p className="text-sm font-semibold text-neutral-800 dark:text-[#ECECEF]">
            No active ballots in this jurisdiction
          </p>
          <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
            Switch jurisdiction or draft a new measure to open public voting.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMeasures.map((measure) => {
            const results = computeBallotResults(measure, social.currentUserId);
            const selectedId = stagedChoice[measure.id] ?? results.userVotedOptionId ?? '';
            const rankOrder = getRankOrder(measure);
            const briefOpen = Boolean(expandedBriefs[measure.id]);
            const optionById = new Map(measure.options.map((o) => [o.id, o]));

            return (
              <article
                key={measure.id}
                data-testid={`political-ballot-${measure.id}`}
                className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-5 space-y-4"
              >
                {/* Measure Metadata Header (Zero-Pill Editorial Style) */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-[#9A9AA6]">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="font-mono font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      {measure.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{SCOPE_LABELS[measure.scope]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">
                      {measure.ballotType === 'ranked' ? 'Ranked-Choice Ballot' : measure.ballotType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(measure.createdAt)}</span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                    {measure.closesLabel}
                  </span>
                </div>

                {/* Title & Official Summary */}
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
                    {measure.title}
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-[#B4B4C0] leading-relaxed">
                    {measure.summary}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-[#8E8E9B] font-mono tabular-nums">
                    Fiscal impact: {measure.fiscalImpact}
                  </p>
                </div>

                {/* Expandable Voter Guide: Pro vs Con Official Briefs */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedBriefs((prev) => ({ ...prev, [measure.id]: !prev[measure.id] }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    {briefOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>{briefOpen ? 'Hide Official Voter Guide (Pro / Con)' : 'Read Official Voter Guide (Pro / Con)'}</span>
                  </button>

                  {briefOpen && (
                    <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-neutral-200/80 dark:border-[#27272E]">
                      <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200/80 dark:border-[#27272E] space-y-1">
                        <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          Argument in Favor
                        </div>
                        <p className="text-xs leading-relaxed text-neutral-600 dark:text-[#B4B4C0]">
                          {measure.proBrief}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200/80 dark:border-[#27272E] space-y-1">
                        <div className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                          Argument Against
                        </div>
                        <p className="text-xs leading-relaxed text-neutral-600 dark:text-[#B4B4C0]">
                          {measure.conBrief}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Official Voting Options (Ranked-Choice vs Standard Single Choice) */}
                {measure.ballotType === 'ranked' ? (
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-neutral-500 dark:text-[#9A9AA6]">
                      Rank your choices from 1st preference (top) to {rankOrder.length}th preference:
                    </div>
                    {rankOrder.map((optId, idx) => {
                      const opt = optionById.get(optId);
                      const tally = results.options.find((o) => o.id === optId);
                      if (!opt) return null;
                      return (
                        <div
                          key={optId}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#111113]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-neutral-200/80 dark:bg-[#23232B] text-xs font-mono font-bold text-neutral-800 dark:text-[#ECECEF] flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                                {opt.label}
                              </div>
                              {opt.summary && (
                                <div className="text-[11px] text-neutral-500 dark:text-[#8E8E9B] truncate">
                                  {opt.summary}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
                              {tally?.percent || 0}% 1st-pref
                            </span>
                            <button
                              type="button"
                              aria-label={`Move ${opt.label} up`}
                              disabled={idx === 0}
                              onClick={() => moveRankItem(measure, idx, -1)}
                              className="p-1 rounded border border-neutral-200 dark:border-[#2E2E38] text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-white disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${opt.label} down`}
                              disabled={idx === rankOrder.length - 1}
                              onClick={() => moveRankItem(measure, idx, 1)}
                              className="p-1 rounded border border-neutral-200 dark:border-[#2E2E38] text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-white disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {results.options.map((opt) => {
                      const isSelected = selectedId === opt.id;
                      const isRecorded = results.userVotedOptionId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`ballot-opt-${opt.id}`}
                          onClick={() =>
                            setStagedChoice((prev) => ({ ...prev, [measure.id]: opt.id }))
                          }
                          className={`relative w-full text-left overflow-hidden rounded-lg border transition-colors ${
                            isSelected
                              ? 'border-[var(--accent)] bg-white dark:bg-[#191922]'
                              : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#111113] hover:border-neutral-300 dark:hover:border-[#3A3A46]'
                          }`}
                        >
                          <div
                            className="absolute inset-y-0 left-0 transition-all duration-300"
                            style={{
                              width: `${opt.percent}%`,
                              backgroundColor: isSelected ? 'var(--accent)' : '#64748b',
                              opacity: isSelected ? 0.16 : 0.09,
                            }}
                          />
                          <div className="relative px-3.5 py-2.5 flex items-center justify-between gap-3">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                                    : 'border-neutral-300 dark:border-[#424250]'
                                }`}
                              >
                                {isSelected && <Check className="w-2.5 h-2.5" />}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                                  {opt.label}
                                  {isRecorded && (
                                    <span className="ml-2 text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                                      (Your Recorded Vote)
                                    </span>
                                  )}
                                </div>
                                {(opt.partyOrSponsor || opt.summary) && (
                                  <div className="text-[11px] text-neutral-500 dark:text-[#8E8E9B] mt-0.5">
                                    {[opt.partyOrSponsor, opt.summary].filter(Boolean).join(' · ')}
                                  </div>
                                )}
                              </div>
                            </div>
                            <span className="text-xs font-mono tabular-nums text-neutral-600 dark:text-[#9A9AA6] shrink-0">
                              {opt.percent}% ({opt.count})
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Ballot Footer: Turnout Quorum + Cast Ballot Action + Verification Receipt */}
                <div className="pt-3 border-t border-neutral-200/80 dark:border-[#27272E] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-[200px] flex-1">
                    <div className="flex-1 max-w-[200px] h-1.5 rounded-full bg-neutral-200 dark:bg-[#232329] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${results.quorumPercent}%`,
                          backgroundColor: results.quorumReached ? '#16a34a' : 'var(--accent)',
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
                      Turnout {results.totalVoters}/{results.quorum} quorum ({results.quorumPercent}%)
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {results.receiptCode && (
                      <span
                        data-testid={`ballot-receipt-${measure.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-400"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Receipt {results.receiptCode}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      data-testid={`cast-ballot-${measure.id}`}
                      disabled={measure.ballotType !== 'ranked' && !selectedId}
                      onClick={() => handleCastBallot(measure)}
                      className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap disabled:opacity-40 hover:opacity-95 transition-opacity"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      {results.receiptCode ? 'Update Official Ballot' : 'Cast Official Ballot'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Draft New Political Ballot Measure Modal */}
      {draftOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setDraftOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Draft Political Ballot Measure"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateMeasure}
            className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Draft Official Ballot Measure
              </h3>
              <button
                type="button"
                aria-label="Close ballot drafter"
                onClick={() => setDraftOpen(false)}
                className="p-1 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">Code</label>
                <input
                  type="text"
                  value={draftCode}
                  onChange={(e) => setDraftCode(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">Jurisdiction</label>
                <select
                  value={draftScope}
                  onChange={(e) => setDraftScope(e.target.value as PoliticalScope)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                >
                  <option value="national">National</option>
                  <option value="municipal">Municipal</option>
                  <option value="economic">Economic</option>
                  <option value="charter">Charter</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">Ballot Type</label>
                <select
                  value={draftType}
                  onChange={(e) => setDraftType(e.target.value as 'referendum' | 'election' | 'ranked')}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                >
                  <option value="referendum">Referendum</option>
                  <option value="ranked">Ranked-Choice</option>
                  <option value="election">Multi-Choice</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">Title</label>
              <input
                type="text"
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="e.g. Municipal Open Libraries & Public Fiber Initiative"
                className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">Official Summary</label>
              <textarea
                rows={2}
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                placeholder="Plain-language legislative summary..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">Pro Brief</label>
                <input
                  type="text"
                  value={draftPro}
                  onChange={(e) => setDraftPro(e.target.value)}
                  placeholder="Case in favor..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">Con Brief</label>
                <input
                  type="text"
                  value={draftCon}
                  onChange={(e) => setDraftCon(e.target.value)}
                  placeholder="Case against..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-neutral-500">Ballot Choices</label>
              {draftOptions.map((opt, idx) => (
                <input
                  key={idx}
                  type="text"
                  value={opt}
                  onChange={(e) =>
                    setDraftOptions((prev) => prev.map((it, i) => (i === idx ? e.target.value : it)))
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                />
              ))}
              {draftOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setDraftOptions((prev) => [...prev, ''])}
                  className="text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  + Add choice
                </button>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDraftOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!draftTitle.trim()}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Publish Ballot
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
