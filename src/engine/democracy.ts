import {
  CommentStance,
  PolicyCategory,
  PolicyItemKind,
  PolicyWallItem,
  PoliticalParty,
  VerifiedPoliticalThread,
} from '../types/social';

export const POLICY_CATEGORIES: PolicyCategory[] = [
  'Housing & Transit',
  'Economy & Labor',
  'Digital Rights',
  'Climate & Energy',
  'Education & Health',
  'Civic Reform',
];

export interface PolicyScoreBreakdown {
  upvotes: number;
  downvotes: number;
  netVotes: number;
  totalVotes: number;
  approvalPercent: number;
  userReposts: number;
  partyReposts: number;
  totalReposts: number;
  mandateScore: number;
  consensusTier: 'Strong Mandate' | 'Growing Support' | 'Active Debate' | 'Low Support';
}

export interface MandateRankedItem {
  item: PolicyWallItem;
  partyName: string;
  partyHandle: string;
  partyEmblem: string;
  partyAccent: string;
  rank: number;
  score: PolicyScoreBreakdown;
}

export interface MandateSummary {
  totalVotesCast: number;
  totalReposts: number;
  strongMandateCount: number;
  leadingCategory: PolicyCategory | null;
}

/**
 * Computes the People's Mandate democratic consensus score for any Policy Idea, Policy, or Policy Package.
 * Rewards broad net support + high approval ratio + repost endorsements from citizens & allied parties,
 * while dampening polarized items with high downvotes.
 */
export function computePolicyScore(item: PolicyWallItem): PolicyScoreBreakdown {
  const upvotes = item.upvotes.length;
  const downvotes = item.downvotes.length;
  const netVotes = upvotes - downvotes;
  const totalVotes = upvotes + downvotes;
  const approvalPercent = totalVotes === 0 ? 50 : Math.round((upvotes / totalVotes) * 100);
  const userReposts = item.repostedByUserIds.length;
  const partyReposts = item.repostedByPartyIds.length;
  const totalReposts = userReposts + partyReposts;

  // Wilson-inspired consensus multiplier: high approval boosts net votes; heavy opposition drags score down.
  const approvalFactor = totalVotes === 0 ? 0.5 : (upvotes + 1) / (totalVotes + 2);
  const repostBoost = userReposts * 2.2 + partyReposts * 4.5;
  const packageBonus = item.kind === 'package' ? 1.08 : item.kind === 'policy' ? 1.0 : 0.94;
  const rawScore = (netVotes * (0.65 + approvalFactor * 0.7) + repostBoost) * packageBonus;
  const mandateScore = Math.round(rawScore * 10) / 10;

  let consensusTier: PolicyScoreBreakdown['consensusTier'] = 'Active Debate';
  if (approvalPercent >= 72 && netVotes >= 3) {
    consensusTier = 'Strong Mandate';
  } else if (approvalPercent >= 58 && netVotes >= 1) {
    consensusTier = 'Growing Support';
  } else if (netVotes < 0 || approvalPercent < 42) {
    consensusTier = 'Low Support';
  }

  return {
    upvotes,
    downvotes,
    netVotes,
    totalVotes,
    approvalPercent,
    userReposts,
    partyReposts,
    totalReposts,
    mandateScore,
    consensusTier,
  };
}

export function computePeopleMandate(
  items: PolicyWallItem[],
  parties: PoliticalParty[],
  opts?: {
    category?: PolicyCategory | 'All';
    kind?: PolicyItemKind | 'all';
    query?: string;
  }
): { ranked: MandateRankedItem[]; summary: MandateSummary } {
  const partyMap = new Map(parties.map((p) => [p.id, p]));
  const cat = opts?.category ?? 'All';
  const kind = opts?.kind ?? 'all';
  const q = (opts?.query || '').trim().toLowerCase();

  // Only rank canonical policy proposals (not duplicate repost wrappers on another wall)
  const canonical = items.filter((item) => {
    if (item.repostOfId) return false;
    if (cat !== 'All' && item.category !== cat) return false;
    if (kind !== 'all' && item.kind !== kind) return false;
    if (!q) return true;
    const party = partyMap.get(item.partyId);
    return (
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.bulletPoints.some((b) => b.toLowerCase().includes(q)) ||
      (party && party.name.toLowerCase().includes(q))
    );
  });

  const scored = canonical
    .map((item) => {
      const party = partyMap.get(item.partyId);
      return {
        item,
        partyName: party?.name || 'Independent Coalition',
        partyHandle: party?.handle || 'independent',
        partyEmblem: party?.emblem || '🏛️',
        partyAccent: party?.accentColor || '#3b82f6',
        score: computePolicyScore(item),
      };
    })
    .sort((a, b) => {
      if (b.score.mandateScore !== a.score.mandateScore) {
        return b.score.mandateScore - a.score.mandateScore;
      }
      if (b.score.approvalPercent !== a.score.approvalPercent) {
        return b.score.approvalPercent - a.score.approvalPercent;
      }
      return b.score.netVotes - a.score.netVotes;
    });

  const ranked: MandateRankedItem[] = scored.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  let totalVotesCast = 0;
  let totalReposts = 0;
  let strongMandateCount = 0;
  const categoryScores = new Map<PolicyCategory, number>();

  for (const r of ranked) {
    totalVotesCast += r.score.totalVotes;
    totalReposts += r.score.totalReposts;
    if (r.score.consensusTier === 'Strong Mandate') strongMandateCount += 1;
    categoryScores.set(
      r.item.category,
      (categoryScores.get(r.item.category) || 0) + Math.max(0, r.score.mandateScore)
    );
  }

  let leadingCategory: PolicyCategory | null = null;
  let bestCatScore = -1;
  for (const [c, s] of categoryScores.entries()) {
    if (s > bestCatScore) {
      bestCatScore = s;
      leadingCategory = c;
    }
  }

  return {
    ranked,
    summary: {
      totalVotesCast,
      totalReposts,
      strongMandateCount,
      leadingCategory,
    },
  };
}

export function togglePolicyVote(
  items: PolicyWallItem[],
  itemId: string,
  userId: string,
  direction: 'up' | 'down'
): PolicyWallItem[] {
  return items.map((item) => {
    if (item.id !== itemId) return item;
    const hasUp = item.upvotes.includes(userId);
    const hasDown = item.downvotes.includes(userId);
    let upvotes = item.upvotes.filter((id) => id !== userId);
    let downvotes = item.downvotes.filter((id) => id !== userId);
    if (direction === 'up' && !hasUp) {
      upvotes = [...upvotes, userId];
    } else if (direction === 'down' && !hasDown) {
      downvotes = [...downvotes, userId];
    }
    return { ...item, upvotes, downvotes };
  });
}

export function repostPolicyToSupport(
  items: PolicyWallItem[],
  itemId: string,
  userId: string,
  targetPartyId?: string
): { items: PolicyWallItem[]; reposted: boolean } {
  const source = items.find((i) => i.id === itemId);
  if (!source) return { items, reposted: false };

  const alreadyUserReposted = source.repostedByUserIds.includes(userId);
  const alreadyPartyReposted = targetPartyId
    ? source.repostedByPartyIds.includes(targetPartyId)
    : false;

  // If reposting onto a specific party wall
  if (targetPartyId && targetPartyId !== source.partyId) {
    if (alreadyPartyReposted) {
      return {
        items: items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                repostedByPartyIds: i.repostedByPartyIds.filter((pid) => pid !== targetPartyId),
              }
            : i
        ),
        reposted: false,
      };
    }
    return {
      items: items.map((i) =>
        i.id === itemId
          ? {
              ...i,
              repostedByUserIds: alreadyUserReposted
                ? i.repostedByUserIds
                : [...i.repostedByUserIds, userId],
              repostedByPartyIds: [...i.repostedByPartyIds, targetPartyId],
            }
          : i
      ),
      reposted: true,
    };
  }

  // Personal citizen repost endorsement
  const nextItems = items.map((i) =>
    i.id === itemId
      ? {
          ...i,
          repostedByUserIds: alreadyUserReposted
            ? i.repostedByUserIds.filter((uid) => uid !== userId)
            : [...i.repostedByUserIds, userId],
        }
      : i
  );
  return { items: nextItems, reposted: !alreadyUserReposted };
}

export function getPartyWallItems(items: PolicyWallItem[], partyId: string): PolicyWallItem[] {
  return items
    .filter((item) => item.partyId === partyId || item.repostedByPartyIds.includes(partyId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function createPoliticalParty(
  parties: PoliticalParty[],
  input: {
    id: string;
    name: string;
    emblem: string;
    accentColor: string;
    tagline: string;
    charter: string;
    founderId: string;
    founderName: string;
    isVerifiedFounder: boolean;
    focusAreas: PolicyCategory[];
    nowIso: string;
  }
): { parties: PoliticalParty[]; created?: PoliticalParty; error?: string } {
  if (!input.isVerifiedFounder) {
    return {
      parties,
      error: 'Civic verification is required to found a political party or movement.',
    };
  }
  const cleanName = input.name.trim();
  if (cleanName.length < 3) {
    return { parties, error: 'Party name must be at least 3 characters.' };
  }
  const baseHandle = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  let handle = baseHandle || 'grassroots_party';
  let suffix = 2;
  while (parties.some((p) => p.handle === handle)) {
    handle = `${baseHandle}_${suffix++}`;
  }
  const created: PoliticalParty = {
    id: input.id,
    name: cleanName,
    handle,
    emblem: input.emblem.trim() || '🏛️',
    accentColor: input.accentColor || '#2563eb',
    tagline: input.tagline.trim() || 'Grassroots democratic coalition built by verified citizens.',
    charter:
      input.charter.trim() ||
      'We organize around open policy proposals, transparent voting, and people-first governance.',
    founderId: input.founderId,
    founderName: input.founderName,
    verified: true,
    memberIds: [input.founderId],
    focusAreas: input.focusAreas.length > 0 ? input.focusAreas : ['Civic Reform'],
    createdAt: input.nowIso,
  };
  return { parties: [created, ...parties], created };
}

export function togglePartyMembership(
  parties: PoliticalParty[],
  partyId: string,
  userId: string
): PoliticalParty[] {
  return parties.map((party) => {
    if (party.id !== partyId) return party;
    const isMember = party.memberIds.includes(userId);
    return {
      ...party,
      memberIds: isMember
        ? party.memberIds.filter((id) => id !== userId)
        : [...party.memberIds, userId],
    };
  });
}

export function publishPolicyWallItem(
  items: PolicyWallItem[],
  input: {
    id: string;
    kind: PolicyItemKind;
    partyId: string;
    authorId: string;
    authorName: string;
    isVerifiedAuthor: boolean;
    title: string;
    summary: string;
    bulletPoints: string[];
    category: PolicyCategory;
    nowIso: string;
  }
): { items: PolicyWallItem[]; created?: PolicyWallItem; error?: string } {
  if (!input.isVerifiedAuthor) {
    return {
      items,
      error: 'Only verified citizens can publish policies, ideas, or policy packages.',
    };
  }
  const cleanTitle = input.title.trim();
  const cleanSummary = input.summary.trim();
  if (!cleanTitle || !cleanSummary) {
    return { items, error: 'Title and summary are required.' };
  }
  const created: PolicyWallItem = {
    id: input.id,
    kind: input.kind,
    partyId: input.partyId,
    authorId: input.authorId,
    authorName: input.authorName,
    verifiedAuthor: true,
    title: cleanTitle,
    summary: cleanSummary,
    bulletPoints: input.bulletPoints.map((b) => b.trim()).filter(Boolean),
    category: input.category,
    upvotes: [input.authorId],
    downvotes: [],
    repostedByUserIds: [],
    repostedByPartyIds: [],
    comments: [],
    createdAt: input.nowIso,
  };
  return { items: [created, ...items], created };
}

export function addPolicyComment(
  items: PolicyWallItem[],
  itemId: string,
  comment: {
    id: string;
    authorId: string;
    authorName: string;
    verified: boolean;
    content: string;
    stance?: CommentStance;
    createdAt: string;
  }
): PolicyWallItem[] {
  const trimmed = comment.content.trim();
  if (!trimmed) return items;
  return items.map((item) =>
    item.id === itemId
      ? {
          ...item,
          comments: [...item.comments, { ...comment, content: trimmed }],
        }
      : item
  );
}

export function createVerifiedPoliticalThread(
  threads: VerifiedPoliticalThread[],
  input: {
    id: string;
    title: string;
    body: string;
    category: PolicyCategory;
    authorId: string;
    authorName: string;
    isVerifiedAuthor: boolean;
    linkedPartyId?: string;
    nowIso: string;
  }
): { threads: VerifiedPoliticalThread[]; created?: VerifiedPoliticalThread; error?: string } {
  if (!input.isVerifiedAuthor) {
    return {
      threads,
      error: 'Verified Citizen status is required to open political threads.',
    };
  }
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title || !body) {
    return { threads, error: 'Both a headline and statement are required.' };
  }
  const created: VerifiedPoliticalThread = {
    id: input.id,
    title,
    body,
    category: input.category,
    authorId: input.authorId,
    authorName: input.authorName,
    verifiedAuthor: true,
    linkedPartyId: input.linkedPartyId,
    upvotes: [input.authorId],
    downvotes: [],
    comments: [],
    createdAt: input.nowIso,
  };
  return { threads: [created, ...threads], created };
}

export function togglePoliticalThreadVote(
  threads: VerifiedPoliticalThread[],
  threadId: string,
  userId: string,
  direction: 'up' | 'down'
): VerifiedPoliticalThread[] {
  return threads.map((t) => {
    if (t.id !== threadId) return t;
    const hasUp = t.upvotes.includes(userId);
    const hasDown = t.downvotes.includes(userId);
    let upvotes = t.upvotes.filter((id) => id !== userId);
    let downvotes = t.downvotes.filter((id) => id !== userId);
    if (direction === 'up' && !hasUp) upvotes = [...upvotes, userId];
    else if (direction === 'down' && !hasDown) downvotes = [...downvotes, userId];
    return { ...t, upvotes, downvotes };
  });
}

export function addPoliticalThreadComment(
  threads: VerifiedPoliticalThread[],
  threadId: string,
  comment: {
    id: string;
    authorId: string;
    authorName: string;
    verified: boolean;
    content: string;
    stance?: CommentStance;
    createdAt: string;
  }
): VerifiedPoliticalThread[] {
  const trimmed = comment.content.trim();
  if (!trimmed) return threads;
  return threads.map((t) =>
    t.id === threadId
      ? { ...t, comments: [...t.comments, { ...comment, content: trimmed }] }
      : t
  );
}
