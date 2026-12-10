import {
  BoardListing,
  BoardListingType,
  CvExperience,
  GameEntry,
  GameGenre,
  JobContract,
  JobMatch,
  JobsHubState,
  PoliticalBallotMeasure,
  UserCvProfile,
  WorkDayKey,
  WorkShiftKey,
} from '../types/social';
import { uid } from '../utils/id';

// --- 1. POLITICAL DEMOCRATIC VOTING ENGINE ---

export interface BallotOptionTally {
  id: string;
  label: string;
  partyOrSponsor?: string;
  summary?: string;
  count: number;
  percent: number;
  isLeader: boolean;
}

export interface PoliticalBallotResult {
  totalVoters: number;
  quorum: number;
  quorumPercent: number;
  quorumReached: boolean;
  userVotedOptionId: string | null;
  userRankedOrder: string[] | null;
  receiptCode: string | null;
  options: BallotOptionTally[];
}

export function castPoliticalBallotVote(
  measure: PoliticalBallotMeasure,
  voterId: string,
  selection: { optionId?: string; rankedOrder?: string[] }
): PoliticalBallotMeasure {
  const receiptHash = `CV-${measure.code.replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase()}-${voterId.slice(-3).toUpperCase()}-${((measure.id.length * 7919) % 9000) + 1000}`;

  if (measure.ballotType === 'ranked' && selection.rankedOrder && selection.rankedOrder.length > 0) {
    const firstChoice = selection.rankedOrder[0];
    const nextOptions = measure.options.map((opt) => {
      const cleaned = opt.votes.filter((id) => id !== voterId);
      return opt.id === firstChoice ? { ...opt, votes: [...cleaned, voterId] } : { ...opt, votes: cleaned };
    });
    return {
      ...measure,
      options: nextOptions,
      rankedVotes: {
        ...(measure.rankedVotes || {}),
        [voterId]: selection.rankedOrder,
      },
      receipts: {
        ...(measure.receipts || {}),
        [voterId]: receiptHash,
      },
    };
  }

  if (!selection.optionId) return measure;
  const nextOptions = measure.options.map((opt) => {
    const cleaned = opt.votes.filter((id) => id !== voterId);
    return opt.id === selection.optionId ? { ...opt, votes: [...cleaned, voterId] } : { ...opt, votes: cleaned };
  });

  return {
    ...measure,
    options: nextOptions,
    receipts: {
      ...(measure.receipts || {}),
      [voterId]: receiptHash,
    },
  };
}

export function computeBallotResults(
  measure: PoliticalBallotMeasure,
  currentUserId: string
): PoliticalBallotResult {
  const uniqueVoters = new Set<string>();
  let userVotedOptionId: string | null = null;

  for (const opt of measure.options) {
    for (const v of opt.votes) {
      uniqueVoters.add(v);
      if (v === currentUserId) userVotedOptionId = opt.id;
    }
  }

  const totalVoters = uniqueVoters.size;
  const quorum = Math.max(1, measure.quorum || 10);
  const quorumPercent = Math.min(100, Math.round((totalVoters / quorum) * 100));
  const maxVotes = Math.max(0, ...measure.options.map((o) => o.votes.length));

  const options: BallotOptionTally[] = measure.options.map((opt) => {
    const count = opt.votes.length;
    const percent = totalVoters === 0 ? 0 : Math.round((count / totalVoters) * 100);
    return {
      id: opt.id,
      label: opt.label,
      partyOrSponsor: opt.partyOrSponsor,
      summary: opt.summary,
      count,
      percent,
      isLeader: maxVotes > 0 && count === maxVotes,
    };
  });

  return {
    totalVoters,
    quorum,
    quorumPercent,
    quorumReached: totalVoters >= quorum,
    userVotedOptionId,
    userRankedOrder: measure.rankedVotes?.[currentUserId] || null,
    receiptCode: measure.receipts?.[currentUserId] || null,
    options,
  };
}

// --- 2. GAMING HUB FILTERING & ORGANIZATION ENGINE ---

export type GameSortMode = 'newest' | 'popular' | 'top_rated';

export function filterAndSortGames(
  games: GameEntry[],
  opts: {
    genre?: GameGenre | 'All';
    platform?: 'All' | 'Web' | 'Desktop' | 'Mobile' | 'Console';
    seekingHelpOnly?: boolean;
    query?: string;
    sort?: GameSortMode;
  }
): GameEntry[] {
  const q = (opts.query || '').trim().toLowerCase();
  const filtered = games.filter((g) => {
    if (opts.genre && opts.genre !== 'All' && g.genre !== opts.genre) return false;
    if (opts.platform && opts.platform !== 'All' && !g.platforms.includes(opts.platform)) {
      return false;
    }
    if (opts.seekingHelpOnly && (!g.seekingHelpRoles || g.seekingHelpRoles.length === 0)) {
      return false;
    }
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.tagline.toLowerCase().includes(q) ||
      g.studioName.toLowerCase().includes(q) ||
      g.genre.toLowerCase().includes(q) ||
      g.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const sortMode = opts.sort || 'newest';
  return [...filtered].sort((a, b) => {
    if (sortMode === 'popular') return b.playersCount - a.playersCount;
    if (sortMode === 'top_rated') return b.rating - a.rating;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function groupGamesByGenre(games: GameEntry[]): { genre: GameGenre; items: GameEntry[] }[] {
  const order: GameGenre[] = ['Adventure', 'Strategy', 'Mystery', 'Indie RPG', 'Co-op', 'Puzzle'];
  const map = new Map<GameGenre, GameEntry[]>();
  for (const g of games) {
    const arr = map.get(g.genre) || [];
    arr.push(g);
    map.set(g.genre, arr);
  }
  return order
    .filter((genre) => (map.get(genre)?.length || 0) > 0)
    .map((genre) => ({ genre, items: map.get(genre)! }));
}

// --- 3. PUBLIC BOARD / MARKETPLACE ENGINE ---

export function toggleBoardVisibleType(
  current: BoardListingType[],
  type: BoardListingType
): BoardListingType[] {
  if (current.includes(type)) {
    const next = current.filter((t) => t !== type);
    return next.length > 0 ? next : [type]; // always keep at least 1 visible category
  }
  return [...current, type];
}

export function filterBoardListings(
  listings: BoardListing[],
  opts: {
    visibleTypes: BoardListingType[];
    activeType?: BoardListingType | 'all';
    query?: string;
    savedOnlyUserId?: string | null;
    sort?: 'newest' | 'popular';
  }
): BoardListing[] {
  const allowed = new Set(opts.visibleTypes);
  const q = (opts.query || '').trim().toLowerCase();

  const filtered = listings.filter((item) => {
    if (!allowed.has(item.type)) return false;
    if (opts.activeType && opts.activeType !== 'all' && item.type !== opts.activeType) {
      return false;
    }
    if (opts.savedOnlyUserId && !item.savedBy.includes(opts.savedOnlyUserId)) {
      return false;
    }
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.priceLabel.toLowerCase().includes(q) ||
      item.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return [...filtered].sort((a, b) => {
    if (opts.sort === 'popular') return b.inquiriesCount - a.inquiriesCount;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

// --- 4. JOBS & EMPLOYMENT (TINDER SWIPE + INTERVIEW + CV) ENGINE ---

export function swipeJobCard(
  hub: JobsHubState,
  cardId: string,
  decision: 'pass' | 'like' | 'superlike',
  nowIso: string = new Date().toISOString()
): { nextHub: JobsHubState; createdMatch: JobMatch | null } {
  const card = hub.cards.find((c) => c.id === cardId);
  if (!card) return { nextHub: hub, createdMatch: null };

  const passedIds =
    decision === 'pass'
      ? Array.from(new Set([...hub.passedIds, cardId]))
      : hub.passedIds.filter((id) => id !== cardId);
  const likedIds =
    decision === 'like' || decision === 'superlike'
      ? Array.from(new Set([...hub.likedIds, cardId]))
      : hub.likedIds;
  const superLikedIds =
    decision === 'superlike'
      ? Array.from(new Set([...hub.superLikedIds, cardId]))
      : hub.superLikedIds;

  let matches = hub.matches;
  let activeMatchId = hub.activeMatchId;
  let createdMatch: JobMatch | null = null;

  const isMutual =
    (decision === 'like' || decision === 'superlike') &&
    (card.mutualInterest || decision === 'superlike');

  if (isMutual && !hub.matches.some((m) => m.cardId === cardId)) {
    createdMatch = {
      id: uid('jmatch'),
      cardId,
      matchedAt: nowIso,
      stage: 'Matched',
      interviewNotes: `Matched on ${card.title} at ${card.organization}.`,
      messages: [
        {
          id: uid('imsg'),
          sender: 'them',
          text: `It's a match! Thanks for connecting regarding ${card.title} (${card.organization}). Would you like to pick an interview slot or chat right here?`,
          createdAt: nowIso,
        },
      ],
    };
    matches = [createdMatch, ...hub.matches];
    activeMatchId = createdMatch.id;
  }

  return {
    nextHub: {
      ...hub,
      passedIds,
      likedIds,
      superLikedIds,
      matches,
      activeMatchId,
    },
    createdMatch,
  };
}

export const SUGGESTED_JOB_TAGS: string[] = [
  'remote',
  'design',
  'react',
  'typescript',
  'entry',
  'part-time',
  'gig',
  'games',
  'writing',
  'research',
  'webgl',
  'figma',
  'contract',
  'flexible',
];

export function normalizeJobTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLowerCase();
}

export function addJobTag(tags: string[], raw: string): string[] {
  const clean = normalizeJobTag(raw);
  if (!clean) return tags;
  if (tags.some((t) => normalizeJobTag(t) === clean)) return tags;
  return [...tags, clean];
}

export function removeJobTag(tags: string[], target: string): string[] {
  const clean = normalizeJobTag(target);
  return tags.filter((t) => normalizeJobTag(t) !== clean);
}

export function filterSuggestedJobTags(
  catalog: string[],
  selectedTags: string[],
  query: string
): string[] {
  const selectedSet = new Set(selectedTags.map(normalizeJobTag));
  const q = normalizeJobTag(query);
  return catalog.filter((tag) => {
    const norm = normalizeJobTag(tag);
    if (selectedSet.has(norm)) return false;
    if (!q) return true;
    return norm.includes(q);
  });
}

export function getCardMatchedJobTags(
  card: import('../types/social').JobCard,
  selectedTags: string[] = []
): string[] {
  if (!selectedTags || selectedTags.length === 0) return [];
  const haystack = [
    card.title,
    card.organization,
    card.industry,
    card.experienceLevel,
    card.location,
    card.commitment,
    card.summary,
    ...card.skills,
    ...card.highlights,
  ]
    .join(' ')
    .toLowerCase();

  return selectedTags
    .map(normalizeJobTag)
    .filter((tag) => tag.length > 0 && haystack.includes(tag));
}

export function getRemainingSwipeDeck(hub: JobsHubState) {
  const seen = new Set([...hub.passedIds, ...hub.likedIds]);
  let base = hub.cards.filter((c) => c.kind === hub.discoverKind && !seen.has(c.id));
  const prefs = hub.preferences;

  if (prefs && prefs.respectPreferencesInDeck) {
    base = base.filter((card) => {
      const industryOk =
        prefs.industries.length === 0 ||
        !card.industry ||
        prefs.industries.includes(card.industry);
      const levelOk =
        prefs.experienceLevels.length === 0 ||
        !card.experienceLevel ||
        prefs.experienceLevels.includes(card.experienceLevel);
      const commitmentOk =
        prefs.commitments.length === 0 || prefs.commitments.includes(card.commitment);
      const remoteOk =
        !prefs.remoteMode ||
        prefs.remoteMode === 'Any' ||
        card.location.toLowerCase().includes(prefs.remoteMode.toLowerCase());
      return industryOk && levelOk && commitmentOk && remoteOk;
    });
  }

  const tags = (hub.selectedTags || []).map(normalizeJobTag).filter(Boolean);
  if (tags.length === 0) return base;

  const scored = base
    .map((card) => ({
      card,
      matches: getCardMatchedJobTags(card, tags).length,
    }))
    .filter((entry) => entry.matches > 0)
    .sort((a, b) => b.matches - a.matches);

  return scored.map((entry) => entry.card);
}

export function addCvExperienceEntry(
  cv: UserCvProfile,
  exp: Omit<CvExperience, 'id'>,
  nowIso: string = new Date().toISOString()
): UserCvProfile {
  return {
    ...cv,
    experiences: [{ ...exp, id: uid('exp') }, ...cv.experiences],
    updatedAt: nowIso,
  };
}

export function createContractFromMatch(
  hub: JobsHubState,
  matchId: string,
  counterpartyName: string,
  nowIso: string = new Date().toISOString()
): { nextHub: JobsHubState; contract: JobContract | null } {
  const match = hub.matches.find((m) => m.id === matchId);
  if (!match) return { nextHub: hub, contract: null };
  const existing = (hub.contracts || []).find((c) => c.matchId === matchId);
  if (existing) {
    return {
      nextHub: {
        ...hub,
        activeTab: 'contracts',
        activeContractId: existing.id,
      },
      contract: existing,
    };
  }

  const card = hub.cards.find((c) => c.id === match.cardId);
  if (!card) return { nextHub: hub, contract: null };

  const contract: JobContract = {
    id: uid('contract'),
    matchId: match.id,
    cardId: card.id,
    title: card.title,
    organization: card.organization,
    counterpartyName,
    industry: card.industry || 'Design & Product',
    compensation: card.compensation,
    commitment: card.commitment,
    hoursPerWeek: card.hoursPerWeek || 12,
    startDate: 'Next Monday',
    scopeOfWork: card.summary,
    paymentTerms: 'Weekly or bi-weekly direct payout · Flexible hours tracking',
    termsSummary:
      'Flexible work agreement. You may choose your available weekly hours and work concurrently across multiple roles with zero exclusivity lock-in.',
    status: 'Pending Signature',
    createdAt: nowIso,
  };

  return {
    nextHub: {
      ...hub,
      activeTab: 'contracts',
      activeContractId: contract.id,
      contracts: [contract, ...(hub.contracts || [])],
      matches: hub.matches.map((m) =>
        m.id === matchId && m.stage !== 'Contract Signed'
          ? { ...m, stage: 'Offer Extended' }
          : m
      ),
    },
    contract,
  };
}

export function signJobContract(
  contracts: JobContract[],
  contractId: string,
  signerName: string,
  hoursPerWeek: number,
  nowIso: string = new Date().toISOString()
): JobContract[] {
  const cleanName = signerName.trim();
  if (!cleanName) return contracts;
  const clampedHours = Math.max(1, Math.min(60, Math.round(hoursPerWeek)));

  return contracts.map((c) => {
    if (c.id !== contractId) return c;
    const prefix = c.organization
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'JOB';
    const docCode = `DOC-${prefix}-${((c.id.length * 4931 + clampedHours * 17) % 8999) + 1000}`;
    return {
      ...c,
      hoursPerWeek: clampedHours,
      status: 'Signed & Active',
      signedByName: cleanName,
      signedAt: nowIso,
      documentCode: c.documentCode || docCode,
    };
  });
}

export function updateContractHours(
  contracts: JobContract[],
  contractId: string,
  hoursPerWeek: number
): JobContract[] {
  const clamped = Math.max(1, Math.min(60, Math.round(hoursPerWeek)));
  return contracts.map((c) => (c.id === contractId ? { ...c, hoursPerWeek: clamped } : c));
}

export interface WeeklyGigCapacity {
  committedHours: number;
  capacityHours: number;
  remainingHours: number;
  activeContractsCount: number;
  utilizationPercent: number;
  isOverbooked: boolean;
}

export function computeWeeklyGigCapacity(
  contracts: JobContract[] | undefined,
  weeklyCapacityHours: number
): WeeklyGigCapacity {
  const active = (contracts || []).filter((c) => c.status === 'Signed & Active');
  const committedHours = active.reduce((sum, c) => sum + (c.hoursPerWeek || 0), 0);
  const capacityHours = Math.max(1, weeklyCapacityHours || 35);
  const remainingHours = Math.max(0, capacityHours - committedHours);
  const utilizationPercent = Math.min(100, Math.round((committedHours / capacityHours) * 100));

  return {
    committedHours,
    capacityHours,
    remainingHours,
    activeContractsCount: active.length,
    utilizationPercent,
    isOverbooked: committedHours > capacityHours,
  };
}

export function toggleWeeklyAvailabilitySlot(
  availability: Record<WorkDayKey, WorkShiftKey[]>,
  day: WorkDayKey,
  shift: WorkShiftKey
): Record<WorkDayKey, WorkShiftKey[]> {
  const current = availability[day] || [];
  const next = current.includes(shift)
    ? current.filter((s) => s !== shift)
    : [...current, shift];
  return {
    ...availability,
    [day]: next,
  };
}

