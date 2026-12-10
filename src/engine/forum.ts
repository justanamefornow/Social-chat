import {
  CommentStance,
  ForumComment,
  ForumPoll,
  ForumPost,
  ForumSortMode,
  Server,
  ServerChannel,
  SocialState,
} from '../types/social';
import { uid } from '../utils/id';

export function computeVoteScore(upvotes: string[], downvotes: string[]): number {
  return (upvotes?.length || 0) - (downvotes?.length || 0);
}

/**
 * Reddit-style controversy metric: peaks when total votes are high and
 * upvotes/downvotes are closely split (~50/50).
 */
export function computeControversyScore(upvotes: string[], downvotes: string[]): number {
  const ups = upvotes?.length || 0;
  const downs = downvotes?.length || 0;
  if (ups <= 0 || downs <= 0) return 0;
  const magnitude = ups + downs;
  const balance = ups > downs ? downs / ups : ups / downs;
  return Math.pow(magnitude, balance);
}

/**
 * Time-decayed Hot score favoring strong net score and recent timestamps.
 */
export function computeHotScore(post: ForumPost, nowMs: number = Date.now()): number {
  const score = computeVoteScore(post.upvotes, post.downvotes);
  const ageHours = Math.max(0, (nowMs - new Date(post.createdAt).getTime()) / 3_600_000);
  const sign = score > 0 ? 1 : score < 0 ? -1 : 0;
  const order = Math.log10(Math.max(Math.abs(score), 1));
  return sign * order * 10 - ageHours / 12;
}

export function countAllComments(comments: ForumComment[]): number {
  let total = 0;
  for (const c of comments || []) {
    total += 1 + countAllComments(c.replies || []);
  }
  return total;
}

export function sortForumPosts(
  posts: ForumPost[],
  sortMode: ForumSortMode,
  nowMs: number = Date.now()
): ForumPost[] {
  const copy = [...posts];
  if (sortMode === 'new') {
    return copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  if (sortMode === 'top') {
    return copy.sort((a, b) => {
      const diff = computeVoteScore(b.upvotes, b.downvotes) - computeVoteScore(a.upvotes, a.downvotes);
      if (diff !== 0) return diff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }
  if (sortMode === 'controversial') {
    return copy.sort((a, b) => {
      const diff =
        computeControversyScore(b.upvotes, b.downvotes) -
        computeControversyScore(a.upvotes, a.downvotes);
      if (diff !== 0) return diff;
      return (
        b.upvotes.length +
        b.downvotes.length -
        (a.upvotes.length + a.downvotes.length)
      );
    });
  }
  // default: 'hot'
  return copy.sort((a, b) => computeHotScore(b, nowMs) - computeHotScore(a, nowMs));
}

export function toggleVoteArrays(
  upvotes: string[],
  downvotes: string[],
  userId: string,
  direction: 'up' | 'down'
): { upvotes: string[]; downvotes: string[] } {
  const hasUp = upvotes.includes(userId);
  const hasDown = downvotes.includes(userId);
  let nextUp = upvotes.filter((id) => id !== userId);
  let nextDown = downvotes.filter((id) => id !== userId);

  if (direction === 'up' && !hasUp) {
    nextUp = [...nextUp, userId];
  } else if (direction === 'down' && !hasDown) {
    nextDown = [...nextDown, userId];
  }
  return { upvotes: nextUp, downvotes: nextDown };
}

export function togglePostVote(
  post: ForumPost,
  userId: string,
  direction: 'up' | 'down'
): ForumPost {
  const { upvotes, downvotes } = toggleVoteArrays(post.upvotes, post.downvotes, userId, direction);
  return { ...post, upvotes, downvotes };
}

export function addPostAward(post: ForumPost, emoji: string): ForumPost {
  const existing = post.awards.find((a) => a.emoji === emoji);
  const nextAwards = existing
    ? post.awards.map((a) => (a.emoji === emoji ? { ...a, count: a.count + 1 } : a))
    : [...post.awards, { emoji, count: 1 }];
  return { ...post, awards: nextAwards };
}

export function addNestedComment(
  comments: ForumComment[],
  parentCommentId: string | null,
  authorId: string,
  content: string,
  nowIso: string = new Date().toISOString(),
  stance?: CommentStance
): ForumComment[] {
  const trimmed = content.trim();
  if (!trimmed) return comments;

  const newComment: ForumComment = {
    id: uid('fcmt'),
    authorId,
    content: trimmed,
    stance: stance && stance !== 'neutral' ? stance : undefined,
    createdAt: nowIso,
    upvotes: [authorId],
    downvotes: [],
    replies: [],
  };

  if (!parentCommentId) {
    return [newComment, ...comments];
  }

  const insertRecursive = (list: ForumComment[]): ForumComment[] =>
    list.map((c) => {
      if (c.id === parentCommentId) {
        return { ...c, replies: [...c.replies, newComment] };
      }
      if (c.replies.length > 0) {
        return { ...c, replies: insertRecursive(c.replies) };
      }
      return c;
    });

  return insertRecursive(comments);
}

export function toggleCommentVote(
  comments: ForumComment[],
  commentId: string,
  userId: string,
  direction: 'up' | 'down'
): ForumComment[] {
  return comments.map((c) => {
    if (c.id === commentId) {
      const { upvotes, downvotes } = toggleVoteArrays(c.upvotes, c.downvotes, userId, direction);
      return { ...c, upvotes, downvotes };
    }
    if (c.replies.length > 0) {
      return { ...c, replies: toggleCommentVote(c.replies, commentId, userId, direction) };
    }
    return c;
  });
}

/**
 * Single-choice deliberative poll voting: clicking an option switches or retracts the user's vote.
 */
export function toggleForumPollVote(
  post: ForumPost,
  optionId: string,
  userId: string
): ForumPost {
  if (!post.poll) return post;
  const alreadyVotedThis = post.poll.options.some(
    (opt) => opt.id === optionId && opt.votes.includes(userId)
  );
  const nextOptions = post.poll.options.map((opt) => {
    const cleaned = opt.votes.filter((id) => id !== userId);
    if (opt.id === optionId && !alreadyVotedThis) {
      return { ...opt, votes: [...cleaned, userId] };
    }
    return { ...opt, votes: cleaned };
  });
  return {
    ...post,
    poll: { ...post.poll, options: nextOptions },
  };
}

export interface PollOptionSummary {
  id: string;
  label: string;
  votes: string[];
  count: number;
  percent: number;
}

export interface PollSummary {
  totalVotes: number;
  quorum: number;
  quorumPercent: number;
  quorumReached: boolean;
  options: PollOptionSummary[];
}

export function computePollSummary(poll: ForumPoll): PollSummary {
  const uniqueVoters = new Set<string>();
  for (const opt of poll.options) {
    for (const v of opt.votes) uniqueVoters.add(v);
  }
  const totalVotes = uniqueVoters.size;
  const quorum = Math.max(1, poll.quorum || 5);
  const quorumPercent = Math.min(100, Math.round((totalVotes / quorum) * 100));
  const options = poll.options.map((opt) => {
    const count = opt.votes.length;
    const percent = totalVotes === 0 ? 0 : Math.round((count / totalVotes) * 100);
    return { ...opt, count, percent };
  });
  return {
    totalVotes,
    quorum,
    quorumPercent,
    quorumReached: totalVotes >= quorum,
    options,
  };
}

export interface PublicDeliberativeEntry {
  post: ForumPost;
  server: Server;
  channel: ServerChannel;
}

/**
 * Collects all posts from servers whose Democratic / Deliberative channels are marked `isPublic`.
 */
export function collectPublicDeliberativePosts(
  social: SocialState | undefined
): PublicDeliberativeEntry[] {
  if (!social) return [];
  const entries: PublicDeliberativeEntry[] = [];
  for (const sid of social.serverOrder) {
    const server = social.servers[sid];
    if (!server) continue;
    for (const channel of server.channels) {
      if (channel.type === 'democratic' && channel.isPublic) {
        const posts = social.forumPosts?.[channel.id] || [];
        for (const post of posts) {
          entries.push({ post, server, channel });
        }
      }
    }
  }
  return entries.sort(
    (a, b) => new Date(b.post.createdAt).getTime() - new Date(a.post.createdAt).getTime()
  );
}
