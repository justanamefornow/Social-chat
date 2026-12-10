import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileSignature,
  FileText,
  Flame,
  Heart,
  MapPin,
  Mic,
  MicOff,
  Minus,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import {
  JobCard,
  JobCommitmentType,
  JobContract,
  JobExperienceLevel,
  JobIndustry,
  JobPreferences,
  JobsHubState,
  WorkDayKey,
  WorkShiftKey,
} from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  ALL_EXPERIENCE_LEVELS,
  ALL_JOB_COMMITMENTS,
  ALL_JOB_INDUSTRIES,
  WORK_DAYS,
  WORK_SHIFTS,
  createSeededJobsHub,
} from '../../data/communityHubsSeedData';
import {
  addCvExperienceEntry,
  computeWeeklyGigCapacity,
  createContractFromMatch,
  getRemainingSwipeDeck,
  signJobContract,
  swipeJobCard,
  toggleWeeklyAvailabilitySlot,
  updateContractHours,
} from '../../engine/communityHubs';
import { createBlock } from '../../engine/blocks';
import { uid } from '../../utils/id';
import { UserAvatar } from './UserAvatar';

const INTERVIEW_SLOTS = [
  'Tomorrow · 10:00 AM',
  'Tomorrow · 2:30 PM',
  'Thursday · 11:00 AM',
  'Friday · 4:00 PM',
];

const REMOTE_MODES: JobPreferences['remoteMode'][] = ['Remote', 'Hybrid', 'On-Site', 'Any'];

function slugifyTestId(val: string): string {
  return val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export const JobsHubStage: React.FC = () => {
  const { state, updateSocial, createPage, showToast } = useWorkspace();
  const social = state.social;

  const seededDefaults = useMemo(() => createSeededJobsHub(), []);
  const hub: JobsHubState = useMemo(() => {
    const raw = social?.jobsHub || seededDefaults;
    return {
      ...seededDefaults,
      ...raw,
      preferences: {
        ...seededDefaults.preferences!,
        ...(raw.preferences || {}),
      },
      contracts:
        raw.contracts && raw.contracts.length > 0
          ? raw.contracts
          : seededDefaults.contracts || [],
      weeklyAvailability: {
        ...seededDefaults.weeklyAvailability!,
        ...(raw.weeklyAvailability || {}),
      },
    };
  }, [social?.jobsHub, seededDefaults]);

  const prefs = hub.preferences!;
  const contracts = hub.contracts || [];
  const availability = hub.weeklyAvailability!;

  const [lastMatchedId, setLastMatchedId] = useState<string | null>(null);
  const [liveInterviewOpen, setLiveInterviewOpen] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [customSlot, setCustomSlot] = useState('');

  // Contract signing form
  const [signerName, setSignerName] = useState(hub.cv.fullName || '');
  const [agreeTerms, setAgreeTerms] = useState(false);

  // CV form helpers
  const [newSkill, setNewSkill] = useState('');
  const [expRole, setExpRole] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expPeriod, setExpPeriod] = useState('');
  const [expSummary, setExpSummary] = useState('');

  // Post a new Role modal
  const [postOpen, setPostOpen] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postOrg, setPostOrg] = useState('');
  const [postIndustry, setPostIndustry] = useState<JobIndustry>('Design & Product');
  const [postLevel, setPostLevel] = useState<JobExperienceLevel>('Entry / Junior');
  const [postCommitment, setPostCommitment] = useState<JobCommitmentType>('Part-Time');
  const [postHours, setPostHours] = useState(12);
  const [postComp, setPostComp] = useState('$45/hr · Flexible');
  const [postLoc, setPostLoc] = useState('Remote · Async Friendly');
  const [postSummary, setPostSummary] = useState('');
  const [postSkills, setPostSkills] = useState('Figma, React, Writing');

  const updateHub = (mutator: (prev: JobsHubState) => JobsHubState) => {
    updateSocial((s) => {
      const base = s.jobsHub || createSeededJobsHub();
      const hydrated: JobsHubState = {
        ...seededDefaults,
        ...base,
        preferences: {
          ...seededDefaults.preferences!,
          ...(base.preferences || {}),
        },
        contracts:
          base.contracts && base.contracts.length > 0
            ? base.contracts
            : seededDefaults.contracts || [],
        weeklyAvailability: {
          ...seededDefaults.weeklyAvailability!,
          ...(base.weeklyAvailability || {}),
        },
      };
      return {
        ...s,
        jobsHub: mutator(hydrated),
      };
    });
  };

  const deck = useMemo(() => getRemainingSwipeDeck(hub), [hub]);
  const activeCard = deck[0] || null;
  const activeMatch =
    hub.matches.find((m) => m.id === hub.activeMatchId) || hub.matches[0] || null;
  const activeMatchCard = activeMatch
    ? hub.cards.find((c) => c.id === activeMatch.cardId) || null
    : null;
  const activeContract: JobContract | null =
    contracts.find((c) => c.id === hub.activeContractId) || contracts[0] || null;

  const gigCapacity = useMemo(
    () => computeWeeklyGigCapacity(contracts, prefs.weeklyCapacityHours),
    [contracts, prefs.weeklyCapacityHours]
  );

  const pendingContractsCount = contracts.filter((c) => c.status === 'Pending Signature').length;

  useEffect(() => {
    if (activeContract) {
      setSignerName(activeContract.signedByName || hub.cv.fullName || '');
      setAgreeTerms(false);
    }
  }, [activeContract?.id, hub.cv.fullName]);

  // Keyboard shortcuts when browsing the Match deck
  useEffect(() => {
    if (hub.activeTab !== 'discover' || postOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!activeCard) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSwipe('pass');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSwipe('like');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!social) return null;

  const handleSwipe = (decision: 'pass' | 'like' | 'superlike') => {
    if (!activeCard) return;
    const { nextHub, createdMatch } = swipeJobCard(hub, activeCard.id, decision);
    updateHub(() => nextHub);
    if (createdMatch) {
      setLastMatchedId(createdMatch.id);
      showToast(`It's a match with ${activeCard.organization}!`);
    } else if (decision === 'pass') {
      showToast('Skipped for now');
    } else {
      showToast('Interest saved');
    }
  };

  const handleResetDeck = () => {
    updateHub((prev) => ({
      ...prev,
      passedIds: [],
      likedIds: prev.matches.map((m) => m.cardId),
    }));
    showToast('Deck refreshed');
  };

  const handleScheduleSlot = (matchId: string, slot: string) => {
    const clean = slot.trim();
    if (!clean) return;
    updateHub((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === matchId
          ? {
              ...m,
              stage: m.stage === 'Contract Signed' ? 'Contract Signed' : 'Interview Scheduled',
              scheduledSlot: clean,
              messages: [
                ...m.messages,
                {
                  id: uid('imsg'),
                  sender: 'me',
                  text: `Scheduled our interview for ${clean}. Looking forward to chatting!`,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : m
      ),
    }));
    setCustomSlot('');
    showToast(`Interview booked for ${clean}`);
  };

  const handleSendInterviewMsg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatch || !chatInput.trim()) return;
    const text = chatInput.trim();
    updateHub((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === activeMatch.id
          ? {
              ...m,
              messages: [
                ...m.messages,
                {
                  id: uid('imsg'),
                  sender: 'me',
                  text,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : m
      ),
    }));
    setChatInput('');
  };

  const handleProceedToContract = (matchId: string) => {
    const match = hub.matches.find((m) => m.id === matchId);
    const card = match ? hub.cards.find((c) => c.id === match.cardId) : null;
    const contactUser = card ? social.users[card.contactUserId] : null;
    const counterpartyName = contactUser?.displayName || card?.organization || 'Hiring Lead';

    const { nextHub, contract } = createContractFromMatch(hub, matchId, counterpartyName);
    if (!contract) return;
    updateHub(() => nextHub);
    showToast(`Contract ready to review for ${contract.title}`);
  };

  const handleSignActiveContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeContract || !signerName.trim() || !agreeTerms) return;
    updateHub((prev) => {
      const nextContracts = signJobContract(
        prev.contracts || [],
        activeContract.id,
        signerName.trim(),
        activeContract.hoursPerWeek
      );
      const nextMatches = activeContract.matchId
        ? prev.matches.map((m) =>
            m.id === activeContract.matchId ? { ...m, stage: 'Contract Signed' as const } : m
          )
        : prev.matches;
      return {
        ...prev,
        contracts: nextContracts,
        matches: nextMatches,
      };
    });
    showToast(`Contract signed & active with ${activeContract.organization}`);
  };

  const handleSaveContractToJournal = (contract: JobContract) => {
    const blocks = [
      createBlock('heading_1', `Work Agreement — ${contract.title}`),
      createBlock(
        'paragraph',
        `${contract.organization} · Counterparty: ${contract.counterpartyName} · Status: ${contract.status}`
      ),
      createBlock('heading_2', 'Key Terms & Hours'),
      createBlock('bulleted_list', `Compensation: ${contract.compensation}`),
      createBlock(
        'bulleted_list',
        `Weekly Commitment: ${contract.hoursPerWeek} hrs/week (${contract.commitment})`
      ),
      createBlock('bulleted_list', `Start Date: ${contract.startDate}`),
      createBlock('bulleted_list', `Payment Schedule: ${contract.paymentTerms}`),
      createBlock('heading_2', 'Scope of Work'),
      createBlock('paragraph', contract.scopeOfWork),
      createBlock('heading_2', 'Flexible Multi-Job Clause'),
      createBlock('paragraph', contract.termsSummary),
      ...(contract.signedByName
        ? [
            createBlock('heading_2', 'Digital Signature Record'),
            createBlock(
              'paragraph',
              `Signed by ${contract.signedByName} on ${new Date(
                contract.signedAt || contract.createdAt
              ).toLocaleDateString()} · Verification ID: ${contract.documentCode || 'VERIFIED'}`
            ),
          ]
        : []),
    ];
    createPage(null, {
      title: `Contract — ${contract.organization}`,
      icon: '📄',
      blocks,
    });
    updateHub((prev) => ({
      ...prev,
      contracts: (prev.contracts || []).map((c) =>
        c.id === contract.id ? { ...c, savedToJournal: true } : c
      ),
    }));
    showToast('Contract documented in your Personal Journal');
  };

  const toggleIndustryPref = (industry: JobIndustry) => {
    updateHub((prev) => {
      const curr = prev.preferences?.industries || [];
      const next = curr.includes(industry)
        ? curr.filter((i) => i !== industry)
        : [...curr, industry];
      return {
        ...prev,
        preferences: {
          ...prev.preferences!,
          industries: next,
        },
      };
    });
  };

  const toggleLevelPref = (level: JobExperienceLevel) => {
    updateHub((prev) => {
      const curr = prev.preferences?.experienceLevels || [];
      const next = curr.includes(level)
        ? curr.filter((l) => l !== level)
        : [...curr, level];
      return {
        ...prev,
        preferences: {
          ...prev.preferences!,
          experienceLevels: next,
        },
      };
    });
  };

  const toggleCommitmentPref = (commitment: JobCommitmentType) => {
    updateHub((prev) => {
      const curr = prev.preferences?.commitments || [];
      const next = curr.includes(commitment)
        ? curr.filter((c) => c !== commitment)
        : [...curr, commitment];
      return {
        ...prev,
        preferences: {
          ...prev.preferences!,
          commitments: next,
        },
      };
    });
  };

  const handleUpdateCvField = (
    field: keyof Omit<JobsHubState['cv'], 'skills' | 'experiences' | 'updatedAt'>,
    value: string
  ) => {
    updateHub((prev) => ({
      ...prev,
      cv: {
        ...prev.cv,
        [field]: value,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newSkill.trim();
    if (!cleaned || hub.cv.skills.includes(cleaned)) return;
    updateHub((prev) => ({
      ...prev,
      cv: {
        ...prev.cv,
        skills: [...prev.cv.skills, cleaned],
        updatedAt: new Date().toISOString(),
      },
    }));
    setNewSkill('');
  };

  const handleRemoveSkill = (skill: string) => {
    updateHub((prev) => ({
      ...prev,
      cv: {
        ...prev.cv,
        skills: prev.cv.skills.filter((s) => s !== skill),
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleAddExperience = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expRole.trim() || !expCompany.trim()) return;
    updateHub((prev) => ({
      ...prev,
      cv: addCvExperienceEntry(prev.cv, {
        role: expRole.trim(),
        company: expCompany.trim(),
        period: expPeriod.trim() || '2026',
        summary: expSummary.trim() || 'Key contributor.',
      }),
    }));
    setExpRole('');
    setExpCompany('');
    setExpPeriod('');
    setExpSummary('');
    showToast('Experience added to your CV');
  };

  const handleExportCvToJournal = () => {
    const blocks = [
      createBlock('heading_1', `${hub.cv.fullName} — Curriculum Vitae`),
      createBlock('paragraph', `${hub.cv.headline} · ${hub.cv.location}`),
      createBlock(
        'paragraph',
        `Availability: ${hub.cv.availability} · Target Rate: ${hub.cv.desiredRate}`
      ),
      createBlock('heading_2', 'Summary'),
      createBlock('paragraph', hub.cv.summary),
      createBlock('heading_2', 'Skills'),
      createBlock('paragraph', hub.cv.skills.join(' · ')),
      createBlock('heading_2', 'Experience'),
      ...hub.cv.experiences.map((exp) =>
        createBlock('bulleted_list', `${exp.role} at ${exp.company} (${exp.period}) — ${exp.summary}`)
      ),
      createBlock('heading_2', 'Education'),
      createBlock('paragraph', hub.cv.education),
    ];
    createPage(null, {
      title: `CV — ${hub.cv.fullName}`,
      icon: '📄',
      blocks,
    });
    showToast('CV saved to your Personal Journal');
  };

  const handlePostRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postOrg.trim()) return;
    const newCard: JobCard = {
      id: uid('job'),
      kind: 'role',
      title: postTitle.trim(),
      organization: postOrg.trim(),
      industry: postIndustry,
      experienceLevel: postLevel,
      location: postLoc.trim() || 'Remote',
      compensation: postComp.trim() || 'Negotiable',
      commitment: postCommitment,
      hoursPerWeek: Math.max(2, Math.min(50, postHours)),
      summary: postSummary.trim() || 'Welcoming team open to flexible hours.',
      highlights: ['Direct chat with hiring lead', 'Flexible weekly schedule'],
      skills: postSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      contactUserId: social.currentUserId,
      accentColor: '#2563eb',
      mutualInterest: true,
    };
    updateHub((prev) => ({
      ...prev,
      activeTab: 'discover',
      discoverKind: 'role',
      cards: [newCard, ...prev.cards],
    }));
    setPostTitle('');
    setPostOrg('');
    setPostSummary('');
    setPostOpen(false);
    showToast('Opportunity added to Match deck');
  };

  const freshMatch = lastMatchedId ? hub.matches.find((m) => m.id === lastMatchedId) : null;
  const freshMatchCard = freshMatch ? hub.cards.find((c) => c.id === freshMatch.cardId) : null;

  return (
    <div
      data-testid="jobs-hub-stage"
      className="flex-1 overflow-y-auto bg-[#FBFBFB] dark:bg-[#0B0B0D] px-5 sm:px-8 py-4"
    >
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Calm Header & 4-Step Segmented Bar */}
        <header className="flex flex-col gap-3 pb-4 border-b border-neutral-200/80 dark:border-[#222228]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-900 dark:text-[#ECECEF]">
                Work &amp; Opportunities
              </h1>
              <p className="text-sm text-neutral-500 dark:text-[#8E8E9E] max-w-2xl">
                Choose the industries and experience levels you want, match at your own pace, book
                interviews, and stack flexible contracts on your schedule.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => updateHub((p) => ({ ...p, activeTab: 'contracts' }))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#CFCFD8] hover:border-neutral-300 dark:hover:border-[#3A3A47] transition-colors whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="font-mono tabular-nums">
                  {gigCapacity.committedHours}/{gigCapacity.capacityHours}h/wk
                </span>
                <span className="text-neutral-400">·</span>
                <span>
                  {gigCapacity.activeContractsCount}{' '}
                  {gigCapacity.activeContractsCount === 1 ? 'active job' : 'active jobs'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPostOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#D5D5DD] hover:bg-neutral-50 dark:hover:bg-[#1E1E24] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Post Role</span>
              </button>
            </div>
          </div>

          {/* 4 Calm Primary Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-neutral-100/90 dark:bg-[#141418] border border-neutral-200/80 dark:border-[#23232A] self-start">
            <button
              type="button"
              data-testid="jobs-tab-discover"
              onClick={() => updateHub((p) => ({ ...p, activeTab: 'discover' }))}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                hub.activeTab === 'discover'
                  ? 'bg-white dark:bg-[#23232A] text-neutral-900 dark:text-[#ECECEF] shadow-xs'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Match</span>
            </button>

            <button
              type="button"
              data-testid="jobs-tab-matches"
              onClick={() => updateHub((p) => ({ ...p, activeTab: 'matches' }))}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                hub.activeTab === 'matches'
                  ? 'bg-white dark:bg-[#23232A] text-neutral-900 dark:text-[#ECECEF] shadow-xs'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Interviews</span>
              <span className="font-mono tabular-nums text-[11px] text-neutral-400">
                {hub.matches.length}
              </span>
            </button>

            <button
              type="button"
              data-testid="jobs-tab-contracts"
              onClick={() => updateHub((p) => ({ ...p, activeTab: 'contracts' }))}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                hub.activeTab === 'contracts'
                  ? 'bg-white dark:bg-[#23232A] text-neutral-900 dark:text-[#ECECEF] shadow-xs'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              <FileSignature className="w-3.5 h-3.5" />
              <span>Contracts &amp; Hours</span>
              <span className="font-mono tabular-nums text-[11px] text-neutral-400">
                {contracts.length}
              </span>
              {pendingContractsCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Pending signature" />
              )}
            </button>

            <button
              type="button"
              data-testid="jobs-tab-cv"
              onClick={() => updateHub((p) => ({ ...p, activeTab: 'cv' }))}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                hub.activeTab === 'cv'
                  ? 'bg-white dark:bg-[#23232A] text-neutral-900 dark:text-[#ECECEF] shadow-xs'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Career Profile &amp; CV</span>
            </button>
          </div>
        </header>

        {/* ============================================================
            TAB 1: MATCH (CALM TINDER-STYLE DECK)
        ============================================================ */}
        {hub.activeTab === 'discover' && (
          <div className="space-y-5">
            {/* Compact Filter & Mode Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-[#151519] border border-neutral-200/80 dark:border-[#25252D]">
                <button
                  type="button"
                  onClick={() => updateHub((p) => ({ ...p, discoverKind: 'role' }))}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    hub.discoverKind === 'role'
                      ? 'bg-white dark:bg-[#24242C] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                      : 'text-neutral-500 dark:text-[#9A9AA6]'
                  }`}
                >
                  Open Roles
                </button>
                <button
                  type="button"
                  onClick={() => updateHub((p) => ({ ...p, discoverKind: 'talent' }))}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    hub.discoverKind === 'talent'
                      ? 'bg-white dark:bg-[#24242C] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                      : 'text-neutral-500 dark:text-[#9A9AA6]'
                  }`}
                >
                  Meet Talent
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <button
                  type="button"
                  data-testid="jobs-pref-filter-toggle"
                  onClick={() =>
                    updateHub((p) => ({
                      ...p,
                      preferences: {
                        ...p.preferences!,
                        respectPreferencesInDeck: !p.preferences?.respectPreferencesInDeck,
                      },
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors ${
                    prefs.respectPreferencesInDeck
                      ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                      : 'border-neutral-200 dark:border-[#27272E] text-neutral-500 dark:text-[#9A9AA6]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>
                    {prefs.respectPreferencesInDeck
                      ? `Tailored (${prefs.experienceLevels.length} levels · ${prefs.industries.length} industries)`
                      : 'Showing All Opportunities'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updateHub((p) => ({ ...p, activeTab: 'cv' }))}
                  className="text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] underline underline-offset-2"
                >
                  Edit preferences
                </button>

                <span className="text-neutral-400 font-mono tabular-nums">
                  {deck.length} left
                </span>
              </div>
            </div>

            {/* Fresh Match Notification Banner */}
            {freshMatch && freshMatchCard && (
              <div
                data-testid="job-match-banner"
                className="max-w-xl mx-auto p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      It&apos;s a match with {freshMatchCard.organization}
                    </div>
                    <div className="text-xs text-neutral-600 dark:text-[#9A9AA6]">
                      {freshMatchCard.title} · Ready to book a quick chat or interview.
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="open-fresh-match-btn"
                    onClick={() => {
                      updateHub((p) => ({
                        ...p,
                        activeTab: 'matches',
                        activeMatchId: freshMatch.id,
                      }));
                      setLastMatchedId(null);
                    }}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Schedule Interview
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss match notice"
                    onClick={() => setLastMatchedId(null)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Swipe Card Deck */}
            {activeCard ? (
              <div className="max-w-xl mx-auto space-y-3.5">
                <article
                  data-testid="job-active-card"
                  className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] shadow-xs overflow-hidden"
                >
                  <div
                    className="h-1 w-full"
                    style={{ backgroundColor: activeCard.accentColor }}
                  />
                  <div className="p-5 sm:p-6 space-y-3.5">
                    {/* Clean Unboxed Metadata Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-[#9A9AA6]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-neutral-700 dark:text-[#D0D0D8]">
                          {activeCard.experienceLevel}
                        </span>
                        <span>·</span>
                        <span>{activeCard.industry}</span>
                        <span>·</span>
                        <span>{activeCard.commitment}</span>
                      </div>
                      <span className="font-mono tabular-nums font-medium text-neutral-700 dark:text-[#D5D5DD]">
                        ~{activeCard.hoursPerWeek} hrs/wk
                      </span>
                    </div>

                    {/* Title + Organization + Pay */}
                    <div className="space-y-2">
                      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-900 dark:text-[#ECECEF]">
                        {activeCard.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500 dark:text-[#9A9AA6]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800 dark:text-[#D5D5DD]">
                          <Briefcase className="w-3.5 h-3.5 text-neutral-400" />
                          {activeCard.organization}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                          {activeCard.location}
                        </span>
                      </div>
                      <div className="pt-1 text-base font-semibold font-mono tabular-nums text-[var(--accent)]">
                        {activeCard.compensation}
                      </div>
                    </div>

                    {/* Friendly Summary */}
                    <p className="text-sm text-neutral-600 dark:text-[#B4B4C2] leading-relaxed">
                      {activeCard.summary}
                    </p>

                    {/* What to Expect */}
                    <div className="space-y-2 pt-1">
                      <div className="text-xs font-medium text-neutral-500 dark:text-[#8A8A98]">
                        What to expect
                      </div>
                      <ul className="space-y-1.5">
                        {activeCard.highlights.map((h, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-xs text-neutral-700 dark:text-[#CBCBD6]"
                          >
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Skills (Editorial middot list — zero pill clutter) */}
                    <div className="text-xs text-neutral-500 dark:text-[#8E8E9E] pt-1">
                      <span className="font-medium text-neutral-700 dark:text-[#CFCFD8]">
                        Skills:{' '}
                      </span>
                      {activeCard.skills.join(' · ')}
                    </div>

                    {/* Hiring Contact Footer */}
                    {social.users[activeCard.contactUserId] && (
                      <div className="pt-4 border-t border-neutral-100 dark:border-[#23232B] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            user={social.users[activeCard.contactUserId]}
                            size="sm"
                          />
                          <div>
                            <div className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF]">
                              {social.users[activeCard.contactUserId].displayName}
                            </div>
                            <div className="text-[11px] text-neutral-500 dark:text-[#8E8E9E]">
                              Your direct contact for interviews &amp; hours
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-neutral-400">
                          {gigCapacity.remainingHours >= activeCard.hoursPerWeek
                            ? 'Fits your weekly hours'
                            : 'Adjust hours if matched'}
                        </span>
                      </div>
                    )}
                  </div>
                </article>

                {/* Calm Tinder-Style Controls */}
                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    data-testid="job-swipe-pass"
                    onClick={() => handleSwipe('pass')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#27272E] text-sm font-medium text-neutral-600 dark:text-[#9A9AA6] hover:border-neutral-300 dark:hover:border-[#3A3A47] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
                  >
                    <X className="w-4 h-4" />
                    <span>Pass</span>
                  </button>

                  <button
                    type="button"
                    data-testid="job-swipe-super"
                    onClick={() => handleSwipe('superlike')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#27272E] text-sm font-medium text-neutral-700 dark:text-[#D5D5DD] hover:border-[var(--accent)]/50 transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                    <span>Priority</span>
                  </button>

                  <button
                    type="button"
                    data-testid="job-swipe-like"
                    onClick={() => handleSwipe('like')}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Heart className="w-4 h-4" />
                    <span>Interested</span>
                  </button>
                </div>

                <p className="text-center text-[11px] text-neutral-400">
                  Tip: Use <span className="font-mono">←</span> to pass or{' '}
                  <span className="font-mono">→</span> when interested.
                </p>
              </div>
            ) : (
              <div className="max-w-lg mx-auto rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-10 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-full bg-neutral-100 dark:bg-[#22222A] flex items-center justify-center text-neutral-500">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  You&apos;ve seen all matching roles for now
                </h3>
                <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] max-w-sm mx-auto">
                  Broaden your industries or experience levels in Career Profile, or refresh the
                  deck to take a second look.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {(hub.selectedTags || []).length > 0 && (
                    <button
                      type="button"
                      data-testid="jobs-empty-clear-tags"
                      onClick={() => updateHub((p) => ({ ...p, selectedTags: [] }))}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#2E2E38] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-50 dark:hover:bg-[#1E1E26]"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Clear Top Tags</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetDeck}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Refresh Deck</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateHub((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences!,
                          respectPreferencesInDeck: false,
                        },
                      }))
                    }
                    className="px-3.5 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#2B2B34] text-neutral-700 dark:text-[#CFCFD8]"
                  >
                    Show All Roles
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB 2: INTERVIEWS (SCHEDULE, LIVE CALL & MOVE TO CONTRACT)
        ============================================================ */}
        {hub.activeTab === 'matches' && (
          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5">
            {/* Left List of Matches */}
            <aside className="space-y-2">
              <div className="text-xs font-medium text-neutral-500 dark:text-[#8E8E9E] px-1">
                Your Matches ({hub.matches.length})
              </div>
              {hub.matches.length === 0 ? (
                <div className="p-5 rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] text-xs text-neutral-500">
                  No matches yet. Swipe right on a role in Match to start a conversation.
                </div>
              ) : (
                hub.matches.map((m) => {
                  const card = hub.cards.find((c) => c.id === m.cardId);
                  if (!card) return null;
                  const active = activeMatch?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        updateHub((p) => ({ ...p, activeMatchId: m.id }));
                        setLiveInterviewOpen(false);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors space-y-1 ${
                        active
                          ? 'bg-white dark:bg-[#1C1C22] border-[var(--accent)]/60 shadow-2xs'
                          : 'bg-white/70 dark:bg-[#141418] border-neutral-200/80 dark:border-[#24242C] hover:bg-white dark:hover:bg-[#191920]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                        {card.title}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
                        {card.organization}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                        <span
                          className={
                            m.stage === 'Contract Signed'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-neutral-500 dark:text-[#8E8E9E]'
                          }
                        >
                          {m.stage}
                        </span>
                        <span className="font-mono tabular-nums text-neutral-400">
                          {card.hoursPerWeek}h/wk
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </aside>

            {/* Active Match Interview Workspace */}
            {activeMatch && activeMatchCard ? (
              <section className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-5 sm:p-6 space-y-5">
                {/* Match Header + Actions */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-[#23232B]">
                  <div className="space-y-1">
                    <div className="text-xs text-neutral-500 dark:text-[#8E8E9E]">
                      {activeMatchCard.organization} · {activeMatchCard.experienceLevel} ·{' '}
                      <span className="font-mono tabular-nums">
                        {activeMatchCard.hoursPerWeek} hrs/wk
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      {activeMatchCard.title}
                    </h2>
                    <div className="text-xs font-mono tabular-nums text-[var(--accent)] font-medium">
                      {activeMatchCard.compensation}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="toggle-live-interview-btn"
                      onClick={() => setLiveInterviewOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#2B2B35] text-neutral-700 dark:text-[#D5D5DD] hover:bg-neutral-50 dark:hover:bg-[#202028] transition-colors"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>{liveInterviewOpen ? 'Leave Call' : 'Interview Room'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="job-proceed-contract-btn"
                      onClick={() => handleProceedToContract(activeMatch.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <FileSignature className="w-3.5 h-3.5" />
                      <span>
                        {contracts.some((c) => c.matchId === activeMatch.id)
                          ? 'Open Contract'
                          : 'Review & Sign Contract'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Live Video/Audio Interview Room */}
                {liveInterviewOpen && (
                  <div
                    data-testid="live-interview-room"
                    className="rounded-xl bg-[#111116] text-white p-5 space-y-4 border border-[#272732]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-medium">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        Live Interview Room · {activeMatchCard.organization}
                      </span>
                      <span className="text-[11px] font-mono text-white/60">
                        {activeMatch.scheduledSlot || 'Instant Drop-in'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="h-36 rounded-lg bg-[#1A1A22] border border-white/10 flex flex-col items-center justify-center gap-2">
                        {social.users[activeMatchCard.contactUserId] && (
                          <UserAvatar
                            user={social.users[activeMatchCard.contactUserId]}
                            size="lg"
                          />
                        )}
                        <span className="text-xs font-medium">
                          {social.users[activeMatchCard.contactUserId]?.displayName || 'Interviewer'}
                        </span>
                      </div>
                      <div className="h-36 rounded-lg bg-[#1A1A22] border border-white/10 flex flex-col items-center justify-center gap-2">
                        <UserAvatar user={social.users[social.currentUserId]} size="lg" />
                        <span className="text-xs text-white/75">
                          You ({camOn ? 'Camera on' : 'Audio only'})
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMicOn((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 ${
                          micOn ? 'bg-white/10 hover:bg-white/15' : 'bg-rose-500/80'
                        }`}
                      >
                        {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                        <span>{micOn ? 'Mic On' : 'Muted'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCamOn((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 ${
                          camOn ? 'bg-white/10 hover:bg-white/15' : 'bg-rose-500/80'
                        }`}
                      >
                        {camOn ? (
                          <Video className="w-3.5 h-3.5" />
                        ) : (
                          <VideoOff className="w-3.5 h-3.5" />
                        )}
                        <span>{camOn ? 'Camera On' : 'Camera Off'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Schedule Interview Time */}
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#111115] border border-neutral-200/80 dark:border-[#23232B] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-800 dark:text-[#DCDCE4]">
                      <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Book an Interview Time</span>
                    </div>
                    {activeMatch.scheduledSlot && (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                        Confirmed: {activeMatch.scheduledSlot}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {INTERVIEW_SLOTS.map((slot) => {
                      const chosen = activeMatch.scheduledSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => handleScheduleSlot(activeMatch.id, slot)}
                          className={`px-3 py-1.5 rounded-lg text-xs transition-colors border ${
                            chosen
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                              : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#18181D] text-neutral-700 dark:text-[#C8C8D2] hover:border-neutral-300 dark:hover:border-[#3A3A47]'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      data-testid="job-custom-slot-input"
                      value={customSlot}
                      onChange={(e) => setCustomSlot(e.target.value)}
                      placeholder="Or suggest your own time (e.g. Monday 1:00 PM)"
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#18181D] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                    <button
                      type="button"
                      disabled={!customSlot.trim()}
                      onClick={() => handleScheduleSlot(activeMatch.id, customSlot)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113] disabled:opacity-40"
                    >
                      Book Slot
                    </button>
                  </div>
                </div>

                {/* Private Interview Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-600 dark:text-[#9A9AA6]">
                    Your Private Prep Notes
                  </label>
                  <textarea
                    rows={2}
                    value={activeMatch.interviewNotes}
                    onChange={(e) =>
                      updateHub((prev) => ({
                        ...prev,
                        matches: prev.matches.map((m) =>
                          m.id === activeMatch.id ? { ...m, interviewNotes: e.target.value } : m
                        ),
                      }))
                    }
                    placeholder="Questions to ask about hours, deliverables, or team rhythm..."
                    className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#26262E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none"
                  />
                </div>

                {/* Interview Chat */}
                <div className="space-y-3 pt-2 border-t border-neutral-100 dark:border-[#23232B]">
                  <div className="text-xs font-medium text-neutral-600 dark:text-[#9A9AA6]">
                    Messages
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {activeMatch.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.sender === 'me' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[82%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                            msg.sender === 'me'
                              ? 'text-white'
                              : 'bg-neutral-100 dark:bg-[#22222A] text-neutral-800 dark:text-[#E4E4EA]'
                          }`}
                          style={
                            msg.sender === 'me' ? { backgroundColor: 'var(--accent)' } : undefined
                          }
                        >
                          {msg.text}
                        </div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendInterviewMsg} className="flex items-center gap-2">
                    <input
                      type="text"
                      data-testid="job-interview-input"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask about scope, flexible hours, or next steps..."
                      className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#26262E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      data-testid="job-interview-send"
                      disabled={!chatInput.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </section>
            ) : (
              <div className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-10 text-center text-xs text-neutral-500">
                Select a match on the left to schedule an interview or review your contract.
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB 3: CONTRACTS & MULTI-JOB GIG HOURS
        ============================================================ */}
        {hub.activeTab === 'contracts' && (
          <div data-testid="jobs-contracts-panel" className="space-y-6">
            {/* Multi-Job Weekly Gig Capacity + Weekly Availability */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Card A: Multi-Job Weekly Capacity */}
              <section className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      Multi-Job Weekly Hours
                    </h2>
                    <p className="text-xs text-neutral-500 dark:text-[#8E8E9E] mt-0.5">
                      Stack multiple flexible roles while keeping your week balanced.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-[#27272E] px-1.5 py-1 text-xs">
                    <button
                      type="button"
                      aria-label="Decrease weekly capacity"
                      onClick={() =>
                        updateHub((p) => ({
                          ...p,
                          preferences: {
                            ...p.preferences!,
                            weeklyCapacityHours: Math.max(
                              8,
                              (p.preferences?.weeklyCapacityHours || 36) - 2
                            ),
                          },
                        }))
                      }
                      className="p-0.5 text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ECECEF]"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-1.5 font-mono tabular-nums text-[11px] text-neutral-700 dark:text-[#D5D5DD] whitespace-nowrap">
                      {gigCapacity.capacityHours}h cap
                    </span>
                    <button
                      type="button"
                      aria-label="Increase weekly capacity"
                      onClick={() =>
                        updateHub((p) => ({
                          ...p,
                          preferences: {
                            ...p.preferences!,
                            weeklyCapacityHours: Math.min(
                              60,
                              (p.preferences?.weeklyCapacityHours || 36) + 2
                            ),
                          },
                        }))
                      }
                      className="p-0.5 text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ECECEF]"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div
                      data-testid="gig-capacity-summary"
                      className="text-xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-[#ECECEF]"
                    >
                      {gigCapacity.committedHours} / {gigCapacity.capacityHours}{' '}
                      <span className="text-xs font-sans font-normal text-neutral-500">
                        hrs/wk across {gigCapacity.activeContractsCount}{' '}
                        {gigCapacity.activeContractsCount === 1 ? 'active job' : 'active jobs'}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        gigCapacity.isOverbooked
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {gigCapacity.isOverbooked
                        ? `${gigCapacity.committedHours - gigCapacity.capacityHours}h over cap`
                        : `${gigCapacity.remainingHours}h open`}
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-neutral-100 dark:bg-[#23232B] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${gigCapacity.utilizationPercent}%`,
                        backgroundColor: gigCapacity.isOverbooked ? '#f59e0b' : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>

                {/* Active Jobs Breakdown */}
                <div className="space-y-1.5 pt-1">
                  {contracts
                    .filter((c) => c.status === 'Signed & Active')
                    .map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-lg bg-neutral-50 dark:bg-[#111115]"
                      >
                        <span className="truncate text-neutral-800 dark:text-[#DCDCE4] font-medium">
                          {c.title}{' '}
                          <span className="font-normal text-neutral-500">· {c.organization}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[var(--accent)] shrink-0">
                          {c.hoursPerWeek}h/wk
                        </span>
                      </div>
                    ))}
                  {gigCapacity.activeContractsCount === 0 && (
                    <p className="text-xs text-neutral-400">
                      Sign a contract below to add its weekly hours to your active schedule.
                    </p>
                  )}
                </div>
              </section>

              {/* Card B: Weekly Availability Matrix */}
              <section
                data-testid="gig-availability-grid"
                className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-5 space-y-3"
              >
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    Hours You&apos;re Available to Work
                  </h2>
                  <p className="text-xs text-neutral-500 dark:text-[#8E8E9E] mt-0.5">
                    Toggle shifts so teams know when you&apos;re open for work or interviews.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr>
                        <th className="py-1.5 pr-2 text-[11px] font-medium text-neutral-400 w-20">
                          Shift
                        </th>
                        {WORK_DAYS.map((day) => (
                          <th
                            key={day}
                            className="py-1.5 px-1 text-center text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]"
                          >
                            {day}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {WORK_SHIFTS.map((shift) => (
                        <tr key={shift}>
                          <td className="py-1 pr-2 text-xs text-neutral-600 dark:text-[#B4B4C2]">
                            {shift}
                          </td>
                          {WORK_DAYS.map((day) => {
                            const active = (availability[day as WorkDayKey] || []).includes(
                              shift as WorkShiftKey
                            );
                            return (
                              <td key={day} className="p-1 text-center">
                                <button
                                  type="button"
                                  data-testid={`avail-${day}-${shift}`}
                                  aria-pressed={active}
                                  aria-label={`${day} ${shift} ${active ? 'available' : 'off'}`}
                                  onClick={() =>
                                    updateHub((prev) => ({
                                      ...prev,
                                      weeklyAvailability: toggleWeeklyAvailabilitySlot(
                                        prev.weeklyAvailability!,
                                        day as WorkDayKey,
                                        shift as WorkShiftKey
                                      ),
                                    }))
                                  }
                                  className={`w-full h-7 rounded-md border text-[11px] flex items-center justify-center transition-colors ${
                                    active
                                      ? 'border-transparent text-white font-medium'
                                      : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111115] text-neutral-400 hover:border-neutral-300 dark:hover:border-[#3A3A47]'
                                  }`}
                                  style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                                >
                                  {active ? <Check className="w-3.5 h-3.5" /> : '–'}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            {/* Contracts & Agreements Split View */}
            <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-5">
              {/* Left Contract List */}
              <aside className="space-y-2">
                <div className="text-xs font-medium text-neutral-500 dark:text-[#8E8E9E] px-1">
                  Contracts &amp; Offers ({contracts.length})
                </div>
                {contracts.map((c) => {
                  const selected = activeContract?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      data-testid={`contract-item-${c.id}`}
                      onClick={() => updateHub((p) => ({ ...p, activeContractId: c.id }))}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors space-y-1 ${
                        selected
                          ? 'bg-white dark:bg-[#1C1C22] border-[var(--accent)]/60 shadow-2xs'
                          : 'bg-white/70 dark:bg-[#141418] border-neutral-200/80 dark:border-[#24242C] hover:bg-white dark:hover:bg-[#191920]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                        {c.title}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
                        {c.organization}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                        <span
                          className={
                            c.status === 'Signed & Active'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {c.status}
                        </span>
                        <span className="font-mono tabular-nums text-neutral-400">
                          {c.hoursPerWeek}h/wk
                        </span>
                      </div>
                    </button>
                  );
                })}
              </aside>

              {/* Right Contract Document Viewer & Signer */}
              {activeContract ? (
                <article className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-[#23232B]">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          data-testid="active-contract-status"
                          className={`font-semibold ${
                            activeContract.status === 'Signed & Active'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {activeContract.status}
                        </span>
                        <span className="text-neutral-300 dark:text-[#3A3A47]">·</span>
                        <span className="text-neutral-500 dark:text-[#8E8E9E]">
                          {activeContract.industry}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        {activeContract.title}
                      </h3>
                      <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                        {activeContract.organization} · Hiring contact: {activeContract.counterpartyName}
                      </p>
                    </div>

                    <button
                      type="button"
                      data-testid="save-contract-journal-btn"
                      onClick={() => handleSaveContractToJournal(activeContract)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#2A2A34] text-neutral-700 dark:text-[#D5D5DD] hover:bg-neutral-50 dark:hover:bg-[#202028] transition-colors whitespace-nowrap"
                    >
                      <FileCheck2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>
                        {activeContract.savedToJournal
                          ? 'Saved to Journal'
                          : 'Document in Journal'}
                      </span>
                    </button>
                  </div>

                  {/* Terms Summary Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#111115]">
                      <div className="text-[11px] text-neutral-400">Compensation</div>
                      <div className="text-xs font-semibold font-mono tabular-nums text-neutral-900 dark:text-[#ECECEF] mt-0.5">
                        {activeContract.compensation}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#111115]">
                      <div className="text-[11px] text-neutral-400">Commitment</div>
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] mt-0.5">
                        {activeContract.commitment}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#111115]">
                      <div className="text-[11px] text-neutral-400">Start Date</div>
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] mt-0.5">
                        {activeContract.startDate}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#111115]">
                      <div className="text-[11px] text-neutral-400">Your Hours</div>
                      <div className="text-xs font-semibold font-mono tabular-nums text-[var(--accent)] mt-0.5">
                        {activeContract.hoursPerWeek} hrs/week
                      </div>
                    </div>
                  </div>

                  {/* Interactive Hours Picker for this Contract */}
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#111115] border border-neutral-200/80 dark:border-[#23232B] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-neutral-800 dark:text-[#DCDCE4]">
                        Choose Your Weekly Hours for {activeContract.organization}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-[#8E8E9E]">
                        Updates your multi-job capacity immediately.
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={4}
                        max={40}
                        step={2}
                        data-testid="contract-hours-input"
                        value={activeContract.hoursPerWeek}
                        onChange={(e) =>
                          updateHub((prev) => ({
                            ...prev,
                            contracts: updateContractHours(
                              prev.contracts || [],
                              activeContract.id,
                              Number(e.target.value)
                            ),
                          }))
                        }
                        className="w-32 accent-[var(--accent)]"
                      />
                      <span className="text-xs font-mono tabular-nums font-semibold text-neutral-900 dark:text-[#ECECEF] whitespace-nowrap shrink-0">
                        {activeContract.hoursPerWeek} hrs/wk
                      </span>
                    </div>
                  </div>

                  {/* Readable Scope & Terms */}
                  <div className="space-y-3 text-xs leading-relaxed">
                    <div>
                      <div className="font-medium text-neutral-800 dark:text-[#DCDCE4] mb-1">
                        Scope of Work
                      </div>
                      <p className="text-neutral-600 dark:text-[#A8A8B6]">
                        {activeContract.scopeOfWork}
                      </p>
                    </div>
                    <div>
                      <div className="font-medium text-neutral-800 dark:text-[#DCDCE4] mb-1">
                        Payment &amp; Multi-Job Flexibility
                      </div>
                      <p className="text-neutral-600 dark:text-[#A8A8B6]">
                        {activeContract.paymentTerms}. {activeContract.termsSummary}
                      </p>
                    </div>
                  </div>

                  {/* Signature / Signed Confirmation Block */}
                  {activeContract.status === 'Signed & Active' ? (
                    <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                            Signed by {activeContract.signedByName}
                          </div>
                          <div className="text-[11px] text-neutral-600 dark:text-[#9A9AA6]">
                            Active · {activeContract.hoursPerWeek} hrs/week committed
                          </div>
                        </div>
                      </div>
                      <span
                        data-testid="contract-doc-code"
                        className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        {activeContract.documentCode}
                      </span>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSignActiveContract}
                      className="p-4 rounded-xl bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] space-y-3"
                    >
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        Sign Agreement Digitally
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-neutral-500 dark:text-[#8E8E9E]">
                            Your Full Legal Name
                          </span>
                          <input
                            type="text"
                            data-testid="contract-signer-input"
                            value={signerName}
                            onChange={(e) => setSignerName(e.target.value)}
                            placeholder="Type your full name to sign"
                            className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#18181D] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                          />
                        </label>
                        <div className="flex items-end">
                          <label className="flex items-start gap-2 text-xs text-neutral-600 dark:text-[#A8A8B6] cursor-pointer py-1">
                            <input
                              type="checkbox"
                              data-testid="contract-agree-checkbox"
                              checked={agreeTerms}
                              onChange={(e) => setAgreeTerms(e.target.checked)}
                              className="mt-0.5 rounded border-neutral-300 accent-[var(--accent)]"
                            />
                            <span>
                              I agree to the scope, {activeContract.hoursPerWeek} hrs/wk schedule,
                              and non-exclusive flexible terms.
                            </span>
                          </label>
                        </div>
                      </div>
                      <div className="flex items-center justify-end">
                        <button
                          type="submit"
                          data-testid="sign-contract-btn"
                          disabled={!signerName.trim() || !agreeTerms}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-40 shadow-xs"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <FileSignature className="w-3.5 h-3.5" />
                          <span>Sign &amp; Activate Contract</span>
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              ) : (
                <div className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-10 text-center text-xs text-neutral-500">
                  No contracts yet. Match with a role and click &ldquo;Review &amp; Sign
                  Contract&rdquo; from Interviews.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 4: CAREER PROFILE, JOB PREFERENCES & CV
        ============================================================ */}
        {hub.activeTab === 'cv' && (
          <div className="space-y-6">
            {/* Part 1: Job Preferences (Industries, Levels, Work Style) */}
            <section
              data-testid="jobs-preferences-panel"
              className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-neutral-100 dark:border-[#23232B]">
                <div>
                  <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    What You&apos;re Looking For
                  </h2>
                  <p className="text-xs text-neutral-500 dark:text-[#8E8E9E] mt-0.5">
                    Pick any industries, experience levels, and work styles — your Match deck
                    updates automatically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => updateHub((p) => ({ ...p, activeTab: 'discover' }))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>See Matching Roles</span>
                </button>
              </div>

              {/* Experience Levels */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-neutral-700 dark:text-[#D5D5DD]">
                  Experience Level
                </div>
                <div className="flex flex-wrap gap-2">
                  {ALL_EXPERIENCE_LEVELS.map((level) => {
                    const active = prefs.experienceLevels.includes(level);
                    return (
                      <button
                        key={level}
                        type="button"
                        data-testid={`pref-level-${slugifyTestId(level)}`}
                        aria-pressed={active}
                        onClick={() => toggleLevelPref(level)}
                        className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                            : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:border-neutral-300 dark:hover:border-[#3A3A47]'
                        }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Industries */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-neutral-700 dark:text-[#D5D5DD]">
                  Industries &amp; Fields
                </div>
                <div className="flex flex-wrap gap-2">
                  {ALL_JOB_INDUSTRIES.map((industry) => {
                    const active = prefs.industries.includes(industry);
                    return (
                      <button
                        key={industry}
                        type="button"
                        data-testid={`pref-industry-${slugifyTestId(industry)}`}
                        aria-pressed={active}
                        onClick={() => toggleIndustryPref(industry)}
                        className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                            : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:border-neutral-300 dark:hover:border-[#3A3A47]'
                        }`}
                      >
                        {industry}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Commitment + Remote + Weekly Hours */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-neutral-700 dark:text-[#D5D5DD]">
                    Work Types
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ALL_JOB_COMMITMENTS.map((comm) => {
                      const active = prefs.commitments.includes(comm);
                      return (
                        <button
                          key={comm}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleCommitmentPref(comm)}
                          className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                              : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6]'
                          }`}
                        >
                          {comm}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-neutral-700 dark:text-[#D5D5DD]">
                      Location Preference
                    </div>
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-[#111115] border border-neutral-200 dark:border-[#25252D]">
                      {REMOTE_MODES.map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            updateHub((p) => ({
                              ...p,
                              preferences: { ...p.preferences!, remoteMode: mode },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                            prefs.remoteMode === mode
                              ? 'bg-white dark:bg-[#24242C] text-neutral-900 dark:text-[#ECECEF] font-medium shadow-2xs'
                              : 'text-neutral-500 dark:text-[#9A9AA6]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-neutral-600 dark:text-[#9A9AA6]">
                      Weekly Hours Capacity
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={8}
                        max={50}
                        step={2}
                        value={prefs.weeklyCapacityHours}
                        onChange={(e) =>
                          updateHub((p) => ({
                            ...p,
                            preferences: {
                              ...p.preferences!,
                              weeklyCapacityHours: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-28 accent-[var(--accent)]"
                      />
                      <span className="font-mono tabular-nums font-medium text-neutral-900 dark:text-[#ECECEF] whitespace-nowrap shrink-0">
                        {prefs.weeklyCapacityHours} hrs/wk
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Part 2: Editable CV + Live Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Left Editor */}
              <section className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      Edit Your CV
                    </h2>
                    <p className="text-xs text-neutral-500 dark:text-[#8E8E9E]">
                      Shared only when you match with a team.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="save-cv-to-journal-btn"
                    onClick={handleExportCvToJournal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#2B2B34] text-neutral-700 dark:text-[#D5D5DD] hover:bg-neutral-50 dark:hover:bg-[#202028]"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Save to Journal</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="text-neutral-500">Full Name</span>
                    <input
                      type="text"
                      value={hub.cv.fullName}
                      onChange={(e) => handleUpdateCvField('fullName', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-neutral-500">Location</span>
                    <input
                      type="text"
                      value={hub.cv.location}
                      onChange={(e) => handleUpdateCvField('location', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="text-neutral-500">Headline</span>
                  <input
                    type="text"
                    data-testid="cv-headline-input"
                    value={hub.cv.headline}
                    onChange={(e) => handleUpdateCvField('headline', e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="text-neutral-500">Availability</span>
                    <input
                      type="text"
                      value={hub.cv.availability}
                      onChange={(e) => handleUpdateCvField('availability', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-neutral-500">Desired Rate / Pay</span>
                    <input
                      type="text"
                      value={hub.cv.desiredRate}
                      onChange={(e) => handleUpdateCvField('desiredRate', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="text-neutral-500">Short Bio</span>
                  <textarea
                    rows={3}
                    value={hub.cv.summary}
                    onChange={(e) => handleUpdateCvField('summary', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] resize-none"
                  />
                </label>

                {/* Skills */}
                <div className="space-y-2">
                  <div className="text-xs text-neutral-500">Skills</div>
                  <div className="flex flex-wrap gap-1.5">
                    {hub.cv.skills.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-neutral-100 dark:bg-[#22222A] text-neutral-800 dark:text-[#DCDCE4]"
                      >
                        {sk}
                        <button
                          type="button"
                          aria-label={`Remove ${sk}`}
                          onClick={() => handleRemoveSkill(sk)}
                          className="text-neutral-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <form onSubmit={handleAddSkill} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      placeholder="Add a skill (e.g. Figma, Python, Writing)"
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113]"
                    >
                      Add
                    </button>
                  </form>
                </div>

                {/* Add Experience */}
                <form
                  onSubmit={handleAddExperience}
                  className="pt-3 border-t border-neutral-100 dark:border-[#23232B] space-y-2.5"
                >
                  <div className="text-xs font-medium text-neutral-700 dark:text-[#D5D5DD]">
                    Add Experience or Project
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={expRole}
                      onChange={(e) => setExpRole(e.target.value)}
                      placeholder="Role (e.g. Junior Designer)"
                      className="px-3 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <input
                      type="text"
                      value={expCompany}
                      onChange={(e) => setExpCompany(e.target.value)}
                      placeholder="Organization or Freelance"
                      className="px-3 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={expPeriod}
                      onChange={(e) => setExpPeriod(e.target.value)}
                      placeholder="Period (e.g. 2024 — Present)"
                      className="px-3 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <input
                      type="text"
                      value={expSummary}
                      onChange={(e) => setExpSummary(e.target.value)}
                      placeholder="One-line highlight"
                      className="px-3 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!expRole.trim() || !expCompany.trim()}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    + Add to CV
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <label className="space-y-1 text-xs">
                    <span className="text-neutral-500">Education</span>
                    <input
                      type="text"
                      value={hub.cv.education}
                      onChange={(e) => handleUpdateCvField('education', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-neutral-500">Portfolio / Link</span>
                    <input
                      type="text"
                      value={hub.cv.portfolioUrl}
                      onChange={(e) => handleUpdateCvField('portfolioUrl', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </label>
                </div>
              </section>

              {/* Right Live Editorial Resume Preview */}
              <aside
                data-testid="cv-live-preview"
                className="rounded-2xl bg-white dark:bg-[#16161A] border border-neutral-200 dark:border-[#26262E] p-6 sm:p-7 space-y-5 self-start"
              >
                <div className="pb-4 border-b border-neutral-100 dark:border-[#23232B] space-y-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                    Live Resume Preview
                  </div>
                  <h3 className="text-xl font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    {hub.cv.fullName || 'Your Name'}
                  </h3>
                  <div className="text-sm font-medium text-[var(--accent)]">
                    {hub.cv.headline || 'Add your headline'}
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-[#8E8E9E] pt-1">
                    {hub.cv.location} · {hub.cv.availability} · {hub.cv.desiredRate}
                  </div>
                </div>

                <p className="text-xs text-neutral-600 dark:text-[#B4B4C2] leading-relaxed">
                  {hub.cv.summary}
                </p>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                    Target Roles
                  </div>
                  <div className="text-xs text-neutral-700 dark:text-[#CFCFD8]">
                    {prefs.experienceLevels.join(', ') || 'Any level'} ·{' '}
                    {prefs.remoteMode} · Up to {prefs.weeklyCapacityHours} hrs/wk
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                    Skills
                  </div>
                  <div className="text-xs text-neutral-700 dark:text-[#CFCFD8]">
                    {hub.cv.skills.join(' · ')}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                    Experience
                  </div>
                  {hub.cv.experiences.map((exp) => (
                    <div key={exp.id} className="group flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                          {exp.role}{' '}
                          <span className="font-normal text-neutral-500">· {exp.company}</span>
                        </div>
                        <div className="text-[11px] font-mono text-neutral-400">{exp.period}</div>
                        <p className="text-xs text-neutral-600 dark:text-[#A8A8B6]">
                          {exp.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${exp.role}`}
                        onClick={() =>
                          updateHub((prev) => ({
                            ...prev,
                            cv: {
                              ...prev.cv,
                              experiences: prev.cv.experiences.filter((x) => x.id !== exp.id),
                            },
                          }))
                        }
                        className="opacity-0 group-hover:opacity-100 p-1 text-neutral-400 hover:text-rose-500 transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-neutral-100 dark:border-[#23232B] flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                  <span>{hub.cv.education}</span>
                  <span className="font-mono text-[11px]">{hub.cv.portfolioUrl}</span>
                </div>
              </aside>
            </div>
          </div>
        )}
      </div>

      {/* Post a New Role Modal */}
      {postOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setPostOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Post a role or gig"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handlePostRole}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Post a Role or Flexible Gig
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setPostOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="Role title (e.g. Junior Frontend Helper)"
                className="px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
              <input
                type="text"
                required
                value={postOrg}
                onChange={(e) => setPostOrg(e.target.value)}
                placeholder="Studio / Team name"
                className="px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <select
                value={postIndustry}
                onChange={(e) => setPostIndustry(e.target.value as JobIndustry)}
                className="px-2.5 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              >
                {ALL_JOB_INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
              <select
                value={postLevel}
                onChange={(e) => setPostLevel(e.target.value as JobExperienceLevel)}
                className="px-2.5 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              >
                {ALL_EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              <select
                value={postCommitment}
                onChange={(e) => setPostCommitment(e.target.value as JobCommitmentType)}
                className="px-2.5 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              >
                {ALL_JOB_COMMITMENTS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={postComp}
                onChange={(e) => setPostComp(e.target.value)}
                placeholder="Pay (e.g. $45/hr)"
                className="px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
              <input
                type="number"
                min={2}
                max={50}
                value={postHours}
                onChange={(e) => setPostHours(Number(e.target.value))}
                placeholder="Hours / wk"
                className="px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
              <input
                type="text"
                value={postLoc}
                onChange={(e) => setPostLoc(e.target.value)}
                placeholder="Location"
                className="px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>

            <textarea
              rows={2}
              value={postSummary}
              onChange={(e) => setPostSummary(e.target.value)}
              placeholder="Friendly overview of the role and what someone can expect..."
              className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] resize-none"
            />

            <input
              type="text"
              value={postSkills}
              onChange={(e) => setPostSkills(e.target.value)}
              placeholder="Helpful skills (comma separated)"
              className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111115] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPostOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Publish Role
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
