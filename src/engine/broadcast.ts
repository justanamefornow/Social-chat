import {
  BroadcastCategory,
  BroadcastState,
  LiveChatMessage,
  LiveStreamEntry,
  PodcastEpisode,
  PodcastShow,
} from '../types/social';

export const BROADCAST_CATEGORIES: BroadcastCategory[] = [
  'All',
  'Tech & Craft',
  'Civic & Philosophy',
  'Music & Synths',
  'Culture & Film',
  'Indie Games',
];

export const PLAYBACK_SPEEDS: readonly (1 | 1.25 | 1.5 | 2)[] = [1, 1.25, 1.5, 2];

export function formatDurationSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function cyclePlaybackSpeed(current: 1 | 1.25 | 1.5 | 2): 1 | 1.25 | 1.5 | 2 {
  const idx = PLAYBACK_SPEEDS.indexOf(current);
  return PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
}

export function filterLiveStreams(
  streams: LiveStreamEntry[],
  category: BroadcastCategory,
  query: string
): LiveStreamEntry[] {
  const q = query.trim().toLowerCase();
  return streams
    .filter((s) => {
      if (category !== 'All' && s.category !== category) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.hostName.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const rank = (st: LiveStreamEntry['status']) =>
        st === 'live' ? 0 : st === 'scheduled' ? 1 : 2;
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      return b.viewerCount - a.viewerCount;
    });
}

export function filterPodcastShows(
  shows: PodcastShow[],
  category: BroadcastCategory,
  formatFilter: 'all' | 'video_podcast' | 'audio_podcast',
  query: string
): PodcastShow[] {
  const q = query.trim().toLowerCase();
  return shows.filter((show) => {
    if (category !== 'All' && show.category !== category) return false;
    if (formatFilter !== 'all' && show.format !== formatFilter) return false;
    if (!q) return true;
    return (
      show.title.toLowerCase().includes(q) ||
      show.hostName.toLowerCase().includes(q) ||
      show.description.toLowerCase().includes(q) ||
      show.tags.some((t) => t.toLowerCase().includes(q)) ||
      show.episodes.some((ep) => ep.title.toLowerCase().includes(q))
    );
  });
}

export function findEpisodeWithShow(
  shows: PodcastShow[],
  episodeId: string | null
): { show: PodcastShow; episode: PodcastEpisode } | null {
  if (!episodeId) return null;
  for (const show of shows) {
    const episode = show.episodes.find((ep) => ep.id === episodeId);
    if (episode) return { show, episode };
  }
  return null;
}

export function toggleSubscribeShow(state: BroadcastState, showId: string): BroadcastState {
  const exists = state.followedShowIds.includes(showId);
  const followedShowIds = exists
    ? state.followedShowIds.filter((id) => id !== showId)
    : [...state.followedShowIds, showId];
  const shows = state.shows.map((s) =>
    s.id === showId
      ? { ...s, subscriberCount: Math.max(0, s.subscriberCount + (exists ? -1 : 1)) }
      : s
  );
  return { ...state, followedShowIds, shows };
}

export function toggleFollowStream(state: BroadcastState, streamId: string): BroadcastState {
  const exists = state.followedStreamIds.includes(streamId);
  const followedStreamIds = exists
    ? state.followedStreamIds.filter((id) => id !== streamId)
    : [...state.followedStreamIds, streamId];
  return { ...state, followedStreamIds };
}

export function toggleQueueEpisode(state: BroadcastState, episodeId: string): BroadcastState {
  const exists = state.queueEpisodeIds.includes(episodeId);
  const queueEpisodeIds = exists
    ? state.queueEpisodeIds.filter((id) => id !== episodeId)
    : [...state.queueEpisodeIds, episodeId];
  return { ...state, queueEpisodeIds };
}

export function appendLiveChatMessage(
  state: BroadcastState,
  streamId: string,
  message: LiveChatMessage
): BroadcastState {
  const trimmed = message.text.trim();
  if (!trimmed) return state;
  return {
    ...state,
    streams: state.streams.map((s) =>
      s.id === streamId
        ? {
            ...s,
            chatMessages: [...s.chatMessages, { ...message, text: trimmed }].slice(-80),
          }
        : s
    ),
  };
}

export function createLiveStreamEntry(
  state: BroadcastState,
  input: {
    id: string;
    title: string;
    hostName: string;
    hostHandle: string;
    hostUserId?: string;
    category: Exclude<BroadcastCategory, 'All'>;
    description: string;
    isVisualPodcast?: boolean;
    thumbnailUrl: string;
    tags: string[];
    nowIso: string;
  }
): BroadcastState {
  const title = input.title.trim();
  if (!title) return state;
  const newStream: LiveStreamEntry = {
    id: input.id,
    title,
    hostName: input.hostName,
    hostHandle: input.hostHandle,
    hostUserId: input.hostUserId,
    category: input.category,
    status: 'live',
    viewerCount: 1,
    thumbnailUrl: input.thumbnailUrl,
    description: input.description.trim() || 'Live studio session on Folio Broadcast.',
    tags: input.tags.length > 0 ? input.tags : [input.category.toLowerCase()],
    startedLabel: 'Started just now',
    isVisualPodcast: input.isVisualPodcast,
    chatMessages: [
      {
        id: `lchat_welcome_${input.id}`,
        authorName: input.hostName,
        authorHandle: input.hostHandle,
        authorColor: '#10b981',
        text: 'Welcome to the live room! Drop your questions and timestamps in chat.',
        createdAt: input.nowIso,
        badge: 'Host',
      },
    ],
  };
  return {
    ...state,
    activeTab: 'live',
    activeStreamId: newStream.id,
    streams: [newStream, ...state.streams],
  };
}
