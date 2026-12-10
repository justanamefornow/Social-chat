import { MediaComment, SocialState } from '../types/social';

export interface MediaFeedItem {
  source: 'feedPost' | 'userPost' | 'userVideo';
  id: string;
  authorType: 'user' | 'server';
  authorId: string;
  title: string;
  caption: string;
  mediaUrl: string;
  videoUrl?: string;
  mediaType: 'image' | 'gif' | 'video' | 'short';
  aspectRatio: '16:9' | '9:16' | '3:4' | '4:5' | '1:1';
  duration?: string;
  views: number;
  soundTrack?: string;
  category: string;
  tags: string[];
  createdAt: string;
  likedBy: string[];
  bookmarkedBy: string[];
  comments: MediaComment[];
}

export function formatCompactViews(views: number): string {
  if (!Number.isFinite(views) || views < 0) return '0 views';
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, '')}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${Math.round(views)} views`;
}

export function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
    const mins = Math.floor(diffMs / 60_000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days}d ago`;
    return `${Math.floor(days / 30)}mo ago`;
  } catch {
    return '';
  }
}

export function clampShortIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(total - 1, index));
}

export function collectYouTubeVideos(social: SocialState): MediaFeedItem[] {
  const list: MediaFeedItem[] = [];

  for (const fp of social.feedPosts || []) {
    if (fp.mediaType === 'video' && fp.mediaUrl) {
      list.push({
        source: 'feedPost',
        id: fp.id,
        authorType: fp.authorType,
        authorId: fp.authorId,
        title: fp.title || fp.caption.slice(0, 72),
        caption: fp.caption,
        mediaUrl: fp.mediaUrl,
        videoUrl: fp.videoUrl,
        mediaType: 'video',
        aspectRatio: '16:9',
        duration: fp.duration || '12:00',
        views: fp.views ?? 14200,
        category: fp.category || 'Studio',
        tags: fp.tags || [],
        createdAt: fp.createdAt,
        likedBy: fp.likedBy || [],
        bookmarkedBy: fp.bookmarkedBy || [],
        comments: fp.comments || [],
      });
    }
  }

  for (const user of Object.values(social.users)) {
    if (user.isBot) continue;
    for (const vid of user.videos || []) {
      list.push({
        source: 'userVideo',
        id: vid.id,
        authorType: 'user',
        authorId: user.id,
        title: vid.title,
        caption: vid.description,
        mediaUrl: vid.thumbnailUrl,
        videoUrl: vid.videoUrl,
        mediaType: 'video',
        aspectRatio: '16:9',
        duration: vid.duration || '08:24',
        views: vid.views ?? 4800,
        category: 'Creator',
        tags: ['video', 'creator'],
        createdAt: vid.createdAt,
        likedBy: vid.likedBy || [],
        bookmarkedBy: [],
        comments: vid.comments || [],
      });
    }
  }

  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function collectVerticalShorts(social: SocialState): MediaFeedItem[] {
  const list: MediaFeedItem[] = [];

  for (const fp of social.feedPosts || []) {
    if (fp.mediaType === 'short' && fp.mediaUrl) {
      list.push({
        source: 'feedPost',
        id: fp.id,
        authorType: fp.authorType,
        authorId: fp.authorId,
        title: fp.title || fp.caption.slice(0, 64),
        caption: fp.caption,
        mediaUrl: fp.mediaUrl,
        videoUrl: fp.videoUrl,
        mediaType: 'short',
        aspectRatio: '9:16',
        duration: fp.duration || '0:45',
        views: fp.views ?? 42000,
        soundTrack: fp.soundTrack || 'Original Audio',
        category: fp.category || 'Shorts',
        tags: fp.tags || [],
        createdAt: fp.createdAt,
        likedBy: fp.likedBy || [],
        bookmarkedBy: fp.bookmarkedBy || [],
        comments: fp.comments || [],
      });
    }
  }

  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function collectPinterestPins(social: SocialState): MediaFeedItem[] {
  const list: MediaFeedItem[] = [];

  for (const fp of social.feedPosts || []) {
    if ((fp.mediaType === 'image' || fp.mediaType === 'gif') && fp.mediaUrl) {
      list.push({
        source: 'feedPost',
        id: fp.id,
        authorType: fp.authorType,
        authorId: fp.authorId,
        title: fp.title || fp.caption.slice(0, 64),
        caption: fp.caption,
        mediaUrl: fp.mediaUrl,
        mediaType: fp.mediaType,
        aspectRatio: fp.aspectRatio || (fp.mediaType === 'gif' ? '16:9' : '3:4'),
        views: fp.views ?? 3400,
        category: fp.category || (fp.mediaType === 'gif' ? 'GIFs' : 'Design'),
        tags: fp.tags || [],
        createdAt: fp.createdAt,
        likedBy: fp.likedBy || [],
        bookmarkedBy: fp.bookmarkedBy || [],
        comments: fp.comments || [],
      });
    }
  }

  for (const user of Object.values(social.users)) {
    if (user.isBot) continue;
    for (const post of user.posts || []) {
      const lowerTags = post.tags.map((t) => t.toLowerCase());
      const inferredCategory =
        post.mediaType === 'gif'
          ? 'GIFs'
          : lowerTags.some((t) => t.includes('arch'))
          ? 'Architecture'
          : lowerTags.some((t) => t.includes('film') || t.includes('cinema'))
          ? 'Cinema'
          : lowerTags.some((t) => t.includes('desk') || t.includes('setup'))
          ? 'Workspace'
          : 'Design';
      list.push({
        source: 'userPost',
        id: post.id,
        authorType: 'user',
        authorId: user.id,
        title: post.caption.slice(0, 68),
        caption: post.caption,
        mediaUrl: post.mediaUrl,
        mediaType: post.mediaType,
        aspectRatio: post.mediaType === 'gif' ? '16:9' : '4:5',
        views: 1900,
        category: inferredCategory,
        tags: post.tags || [],
        createdAt: post.createdAt,
        likedBy: post.likedBy || [],
        bookmarkedBy: [],
        comments: post.comments || [],
      });
    }
  }

  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function extractPinTopics(pins: MediaFeedItem[]): string[] {
  const ordered = ['All', 'Architecture', 'Design', 'Aesthetics', 'Workspace', 'Cinema', 'GIFs'];
  const present = new Set(pins.map((p) => p.category));
  const result = ['All'];
  for (const topic of ordered.slice(1)) {
    if (present.has(topic)) result.push(topic);
  }
  for (const cat of present) {
    if (!result.includes(cat)) result.push(cat);
  }
  return result;
}

export function filterPinsByTopic(pins: MediaFeedItem[], topic: string, query = ''): MediaFeedItem[] {
  const q = query.trim().toLowerCase().replace(/^#/, '');
  return pins.filter((pin) => {
    if (topic && topic !== 'All') {
      const matchesTopic =
        pin.category.toLowerCase() === topic.toLowerCase() ||
        (topic === 'GIFs' && pin.mediaType === 'gif') ||
        pin.tags.some((t) => t.toLowerCase() === topic.toLowerCase());
      if (!matchesTopic) return false;
    }
    if (!q) return true;
    return (
      pin.title.toLowerCase().includes(q) ||
      pin.caption.toLowerCase().includes(q) ||
      pin.category.toLowerCase().includes(q) ||
      pin.tags.some((t) => t.toLowerCase().includes(q))
    );
  });
}
