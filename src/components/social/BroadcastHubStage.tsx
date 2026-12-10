import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CalendarClock,
  Check,
  Film,
  Headphones,
  ListMusic,
  Mic,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  Tv,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { BroadcastCategory, BroadcastState } from '../../types/social';
import {
  appendLiveChatMessage,
  BROADCAST_CATEGORIES,
  createLiveStreamEntry,
  cyclePlaybackSpeed,
  filterLiveStreams,
  filterPodcastShows,
  findEpisodeWithShow,
  formatDurationSeconds,
  toggleFollowStream,
  toggleQueueEpisode,
  toggleSubscribeShow,
} from '../../engine/broadcast';
import {
  BROADCAST_ASSETS,
  createSeededBroadcastState,
} from '../../data/broadcastDemocracySeedData';
import { VideoFeedView } from './VideoFeedView';
import { uid } from '../../utils/id';

export const BroadcastHubStage: React.FC = () => {
  const { state, updateSocial, createPage, showToast } = useWorkspace();
  const social = state.social;
  const broadcast: BroadcastState = social?.broadcast || createSeededBroadcastState();
  const currentUser = social ? social.users[social.currentUserId] : null;

  const [searchQuery, setSearchQuery] = useState('');
  const [podcastFormat, setPodcastFormat] = useState<'all' | 'video_podcast' | 'audio_podcast'>('all');
  const [chatDraft, setChatDraft] = useState('');
  const [streamMuted, setStreamMuted] = useState(false);
  const [streamPlaying, setStreamPlaying] = useState(true);
  const [videoPreviewOpen, setVideoPreviewOpen] = useState(false);
  const [goLiveOpen, setGoLiveOpen] = useState(false);
  const [newStreamTitle, setNewStreamTitle] = useState('');
  const [newStreamDesc, setNewStreamDesc] = useState('');
  const [newStreamCat, setNewStreamCat] = useState<Exclude<BroadcastCategory, 'All'>>('Tech & Craft');
  const [newStreamVisualPod, setNewStreamVisualPod] = useState(true);

  const patchBroadcast = (updater: (prev: BroadcastState) => BroadcastState) => {
    updateSocial((s) => ({
      ...s,
      broadcast: updater(s.broadcast || createSeededBroadcastState()),
    }));
  };

  // Gentle playback timer when podcast episode is playing
  useEffect(() => {
    if (!broadcast.isPlaying || !broadcast.activeEpisodeId) return;
    const found = findEpisodeWithShow(broadcast.shows, broadcast.activeEpisodeId);
    if (!found) return;
    const timer = window.setInterval(() => {
      patchBroadcast((prev) => {
        if (!prev.isPlaying) return prev;
        const nextSec = prev.playbackProgressSec + prev.playbackSpeed;
        if (nextSec >= found.episode.durationSec) {
          return { ...prev, playbackProgressSec: found.episode.durationSec, isPlaying: false };
        }
        return { ...prev, playbackProgressSec: Math.floor(nextSec) };
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [broadcast.isPlaying, broadcast.activeEpisodeId, broadcast.playbackSpeed]);

  const filteredStreams = useMemo(
    () => filterLiveStreams(broadcast.streams, broadcast.selectedCategory, searchQuery),
    [broadcast.streams, broadcast.selectedCategory, searchQuery]
  );

  const activeStream = useMemo(() => {
    return (
      broadcast.streams.find((s) => s.id === broadcast.activeStreamId) ||
      filteredStreams[0] ||
      broadcast.streams[0] ||
      null
    );
  }, [broadcast.streams, broadcast.activeStreamId, filteredStreams]);

  const filteredShows = useMemo(
    () => filterPodcastShows(broadcast.shows, broadcast.selectedCategory, podcastFormat, searchQuery),
    [broadcast.shows, broadcast.selectedCategory, podcastFormat, searchQuery]
  );

  const activeShow = useMemo(() => {
    return (
      broadcast.shows.find((s) => s.id === broadcast.activeShowId) ||
      filteredShows[0] ||
      broadcast.shows[0] ||
      null
    );
  }, [broadcast.shows, broadcast.activeShowId, filteredShows]);

  const nowPlaying = useMemo(
    () => findEpisodeWithShow(broadcast.shows, broadcast.activeEpisodeId),
    [broadcast.shows, broadcast.activeEpisodeId]
  );

  const queuedItems = useMemo(() => {
    return broadcast.queueEpisodeIds
      .map((epId) => findEpisodeWithShow(broadcast.shows, epId))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [broadcast.shows, broadcast.queueEpisodeIds]);

  const handleSendLiveChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStream || !chatDraft.trim()) return;
    patchBroadcast((prev) =>
      appendLiveChatMessage(prev, activeStream.id, {
        id: uid('lchat'),
        authorName: currentUser?.displayName || 'Alex Rivera',
        authorHandle: currentUser?.handle || 'alex',
        authorColor: '#3b82f6',
        text: chatDraft,
        createdAt: new Date().toISOString(),
      })
    );
    setChatDraft('');
  };

  const handleClipToJournal = () => {
    if (!activeStream) return;
    const pageId = createPage(null, {
      title: `Broadcast Notes: ${activeStream.title}`,
      icon: '🎙️',
    });
    if (pageId) {
      showToast('Saved live broadcast notes to your Journal');
    }
  };

  const handleStartLive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStreamTitle.trim()) return;
    patchBroadcast((prev) =>
      createLiveStreamEntry(prev, {
        id: uid('stream'),
        title: newStreamTitle,
        hostName: currentUser?.displayName || 'Alex Rivera',
        hostHandle: currentUser?.handle || 'alex',
        hostUserId: currentUser?.id,
        category: newStreamCat,
        description: newStreamDesc,
        isVisualPodcast: newStreamVisualPod,
        thumbnailUrl:
          newStreamCat === 'Music & Synths'
            ? BROADCAST_ASSETS.liveSynth
            : BROADCAST_ASSETS.liveStudio,
        tags: [newStreamCat.toLowerCase().replace(/\s*&\s*/g, '-'), 'live'],
        nowIso: new Date().toISOString(),
      })
    );
    setNewStreamTitle('');
    setNewStreamDesc('');
    setGoLiveOpen(false);
    showToast('You are now live on Broadcast Studio');
  };

  const playEpisode = (showId: string, episodeId: string, startSec = 0, hasVideo = false) => {
    patchBroadcast((prev) => ({
      ...prev,
      activeShowId: showId,
      activeEpisodeId: episodeId,
      playbackProgressSec: startSec,
      isPlaying: true,
      playerMode: hasVideo ? prev.playerMode : 'audio',
    }));
  };

  const liveCount = broadcast.streams.filter((s) => s.status === 'live').length;

  return (
    <div
      className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--bg-primary)] overflow-hidden"
      data-testid="broadcast-hub-stage"
    >
      {/* Clean Studio Header + Navigation Strip */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] px-6 pt-4 pb-3">
        <div className="max-w-6xl mx-auto flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center shrink-0">
                <Radio size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-[17px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
                    Live, Podcasts &amp; Shows
                  </h1>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-500">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                    {liveCount} Live
                  </span>
                </div>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Studio livestreams, audio &amp; video podcasts, and long-form shows — separate from the social feed.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {broadcast.activeTab !== 'videos' && (
                <div className="relative w-56 hidden sm:block">
                  <Search
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                  />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search streams, shows, hosts..."
                    className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() => setGoLiveOpen(true)}
                data-testid="go-live-btn"
                className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Radio size={13} />
                Go Live
              </button>
            </div>
          </div>

          {/* Primary Tabs + Category Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'live', label: 'Live Now', icon: Radio },
                  { id: 'podcasts', label: 'Podcasts', icon: Headphones },
                  { id: 'videos', label: 'Videos & Shows', icon: Film },
                  { id: 'subscriptions', label: `Library & Queue (${broadcast.queueEpisodeIds.length})`, icon: ListMusic },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = broadcast.activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`broadcast-tab-${tab.id}`}
                    onClick={() => patchBroadcast((p) => ({ ...p, activeTab: tab.id }))}
                    className={`h-7 px-3 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon size={13} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {(broadcast.activeTab === 'live' || broadcast.activeTab === 'podcasts') && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {BROADCAST_CATEGORIES.map((cat) => {
                  const active = broadcast.selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => patchBroadcast((p) => ({ ...p, selectedCategory: cat }))}
                      className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Scrollable Stage */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {broadcast.activeTab === 'videos' ? (
          <div className="h-full" data-testid="broadcast-videos-panel">
            <VideoFeedView />
          </div>
        ) : broadcast.activeTab === 'live' ? (
          <div className="max-w-6xl mx-auto px-6 py-5 space-y-6" data-testid="broadcast-live-panel">
            {/* Active Studio Stream + Live Chat */}
            {activeStream ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* 16:9 Stream Stage */}
                <div className="lg:col-span-8 flex flex-col gap-3">
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-950 border border-[var(--border-subtle)] group">
                    <img
                      src={activeStream.thumbnailUrl}
                      alt={activeStream.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35" />

                    {/* Top Broadcast Overlay */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wide ${
                            activeStream.status === 'live'
                              ? 'bg-rose-600 text-white'
                              : 'bg-zinc-900/85 text-zinc-100 border border-white/15'
                          }`}
                        >
                          {activeStream.status === 'live' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          )}
                          {activeStream.status === 'live' ? 'LIVE' : 'SCHEDULED'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-sm text-white text-[11.5px] font-medium">
                          <Users size={12} />
                          {activeStream.viewerCount.toLocaleString()} watching
                        </span>
                        {activeStream.isVisualPodcast && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/65 backdrop-blur-sm text-amber-200 text-[11px] font-medium">
                            <Video size={11} />
                            Video Podcast
                          </span>
                        )}
                      </div>
                      <span className="px-2 py-1 rounded-md bg-black/60 backdrop-blur-sm text-zinc-200 text-[11px]">
                        {activeStream.startedLabel}
                      </span>
                    </div>

                    {/* Bottom Player Controls */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setStreamPlaying((v) => !v)}
                          className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white flex items-center justify-center transition-colors cursor-pointer"
                          title={streamPlaying ? 'Pause stream' : 'Resume stream'}
                        >
                          {streamPlaying ? <Pause size={14} /> : <Play size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setStreamMuted((v) => !v)}
                          className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white flex items-center justify-center transition-colors cursor-pointer"
                          title={streamMuted ? 'Unmute' : 'Mute'}
                        >
                          {streamMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                        </button>
                        <div className="hidden sm:flex items-center gap-1 ml-1">
                          {[10, 18, 13, 22, 14, 19].map((h, idx) => (
                            <span
                              key={idx}
                              className={`w-0.5 rounded-full bg-rose-400 transition-all ${
                                streamPlaying && !streamMuted ? 'animate-pulse' : 'opacity-30'
                              }`}
                              style={{ height: `${h * 0.65}px` }}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-200 bg-black/55 px-2 py-0.5 rounded">
                        1080p60 · Low Latency
                      </div>
                    </div>
                  </div>

                  {/* Stream Metadata & Actions */}
                  <div className="flex flex-wrap items-start justify-between gap-4 pt-1">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11.5px] text-[var(--text-muted)]">
                        <span className="font-medium text-[var(--text-secondary)]">
                          {activeStream.hostName}
                        </span>
                        <span>·</span>
                        <span>@{activeStream.hostHandle}</span>
                        <span>·</span>
                        <span>{activeStream.category}</span>
                      </div>
                      <h2 className="text-[18px] font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                        {activeStream.title}
                      </h2>
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                        {activeStream.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => patchBroadcast((p) => toggleFollowStream(p, activeStream.id))}
                        className={`h-8 px-3 rounded-lg text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          broadcast.followedStreamIds.includes(activeStream.id)
                            ? 'bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                            : 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                        }`}
                      >
                        {broadcast.followedStreamIds.includes(activeStream.id) ? (
                          <>
                            <Check size={13} /> Following
                          </>
                        ) : (
                          <>
                            <Plus size={13} /> Follow Host
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleClipToJournal}
                        className="h-8 px-3 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <BookmarkPlus size={13} />
                        Note to Journal
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Chat Panel */}
                <div className="lg:col-span-4 flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/55 overflow-hidden min-h-[340px] max-h-[470px]">
                  <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                      Live Room Chat
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {activeStream.chatMessages.length} messages
                    </span>
                  </div>
                  <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
                    {activeStream.chatMessages.map((msg) => (
                      <div key={msg.id} className="text-[12.5px] leading-snug">
                        <span
                          className="font-semibold mr-1.5"
                          style={{ color: msg.authorColor }}
                        >
                          {msg.authorName}
                        </span>
                        {msg.badge && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] mr-1.5">
                            {msg.badge}
                          </span>
                        )}
                        <span className="text-[var(--text-primary)]">{msg.text}</span>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={handleSendLiveChat}
                    className="p-2.5 border-t border-[var(--border-subtle)] flex items-center gap-2 bg-[var(--bg-primary)]"
                  >
                    <input
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      data-testid="live-chat-input"
                      placeholder="Say something in live chat..."
                      className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      data-testid="live-chat-send"
                      className="w-8 h-8 rounded-lg bg-[var(--text-primary)] text-[var(--bg-primary)] flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
                      title="Send live chat message"
                    >
                      <Send size={13} />
                    </button>
                  </form>
                </div>
              </div>
            ) : null}

            {/* Live & Scheduled Channels Shelf */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  Live &amp; Upcoming Broadcasts
                </h3>
                <span className="text-[11.5px] text-[var(--text-muted)]">
                  {filteredStreams.length} channels
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {filteredStreams.map((stream) => {
                  const isActive = activeStream?.id === stream.id;
                  return (
                    <button
                      key={stream.id}
                      type="button"
                      onClick={() =>
                        patchBroadcast((p) => ({ ...p, activeStreamId: stream.id }))
                      }
                      className={`text-left rounded-xl overflow-hidden border transition-all cursor-pointer bg-[var(--bg-secondary)]/45 hover:bg-[var(--bg-secondary)] ${
                        isActive
                          ? 'border-rose-500 ring-1 ring-rose-500/30'
                          : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="relative aspect-video bg-zinc-900 overflow-hidden">
                        <img
                          src={stream.thumbnailUrl}
                          alt={stream.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 left-2 flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold uppercase ${
                              stream.status === 'live'
                                ? 'bg-rose-600 text-white'
                                : 'bg-black/75 text-zinc-200'
                            }`}
                          >
                            {stream.status === 'live' ? 'LIVE' : 'Scheduled'}
                          </span>
                          {stream.isVisualPodcast && (
                            <span className="px-1.5 py-0.5 rounded bg-black/70 text-amber-200 text-[10px] font-medium">
                              Video Pod
                            </span>
                          )}
                        </div>
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10.5px]">
                          {stream.viewerCount.toLocaleString()} {stream.status === 'live' ? 'live' : 'waiting'}
                        </span>
                      </div>
                      <div className="p-3 space-y-1">
                        <div className="text-[13px] font-semibold text-[var(--text-primary)] line-clamp-1">
                          {stream.title}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)] flex items-center justify-between gap-2">
                          <span className="truncate">{stream.hostName}</span>
                          <span className="shrink-0">{stream.category}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : broadcast.activeTab === 'podcasts' ? (
          <div className="max-w-6xl mx-auto px-6 py-5 space-y-6" data-testid="broadcast-podcasts-panel">
            {/* Format Filter Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Podcasts &amp; Visual Shows
                </h2>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Switch seamlessly between studio video podcasts and pure audio listening.
                </p>
              </div>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                {(
                  [
                    { id: 'all', label: 'All Shows' },
                    { id: 'video_podcast', label: 'Video Podcasts' },
                    { id: 'audio_podcast', label: 'Audio Only' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPodcastFormat(opt.id)}
                    className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium cursor-pointer transition-colors ${
                      podcastFormat === opt.id
                        ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Shows Directory Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {filteredShows.map((show) => {
                const selected = activeShow?.id === show.id;
                const subscribed = broadcast.followedShowIds.includes(show.id);
                return (
                  <div
                    key={show.id}
                    onClick={() => patchBroadcast((p) => ({ ...p, activeShowId: show.id }))}
                    className={`group rounded-xl overflow-hidden border transition-all cursor-pointer bg-[var(--bg-secondary)]/45 hover:bg-[var(--bg-secondary)] ${
                      selected
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                        : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="relative aspect-square overflow-hidden bg-zinc-900">
                      <img
                        src={show.coverUrl}
                        alt={show.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 backdrop-blur-sm text-white text-[10.5px] font-medium">
                        {show.format === 'video_podcast' ? (
                          <>
                            <Tv size={10} /> Video + Audio
                          </>
                        ) : (
                          <>
                            <Mic size={10} /> Audio
                          </>
                        )}
                      </span>
                    </div>
                    <div className="p-3 space-y-1.5">
                      <div className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                        {show.title}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                        {show.hostName}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {(show.subscriberCount / 1000).toFixed(1)}k subs
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            patchBroadcast((p) => toggleSubscribeShow(p, show.id));
                          }}
                          className={`h-6 px-2 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                            subscribed
                              ? 'bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                              : 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                          }`}
                        >
                          {subscribed ? 'Subscribed' : 'Subscribe'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Show Episode Catalog & Chapters */}
            {activeShow && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={activeShow.coverUrl}
                      alt={activeShow.title}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[var(--border-subtle)]"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11.5px] text-[var(--text-muted)]">
                        <span>{activeShow.category}</span>
                        <span>·</span>
                        <span>{activeShow.frequencyLabel}</span>
                      </div>
                      <h3 className="text-[17px] font-semibold text-[var(--text-primary)] truncate">
                        {activeShow.title}
                      </h3>
                      <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                        {activeShow.description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => patchBroadcast((p) => toggleSubscribeShow(p, activeShow.id))}
                    className={`h-8 px-3.5 rounded-lg text-[12px] font-medium shrink-0 cursor-pointer transition-colors ${
                      broadcast.followedShowIds.includes(activeShow.id)
                        ? 'bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                        : 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                    }`}
                  >
                    {broadcast.followedShowIds.includes(activeShow.id)
                      ? 'Subscribed ✓'
                      : 'Subscribe to Show'}
                  </button>
                </div>

                <div className="space-y-3">
                  {activeShow.episodes.map((ep) => {
                    const isCurrent = broadcast.activeEpisodeId === ep.id;
                    const inQueue = broadcast.queueEpisodeIds.includes(ep.id);
                    return (
                      <div
                        key={ep.id}
                        className={`rounded-xl p-4 border transition-colors ${
                          isCurrent
                            ? 'bg-[var(--bg-primary)] border-[var(--accent)]'
                            : 'bg-[var(--bg-primary)]/70 border-[var(--border-subtle)]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex items-center gap-2 text-[11.5px] text-[var(--text-muted)]">
                              <span className="font-mono font-medium text-[var(--text-secondary)]">
                                EP {ep.episodeNumber}
                              </span>
                              <span>·</span>
                              <span>{ep.publishedLabel}</span>
                              <span>·</span>
                              <span>{formatDurationSeconds(ep.durationSec)}</span>
                              {ep.hasVideo && (
                                <span className="inline-flex items-center gap-1 text-amber-500 font-medium">
                                  <Video size={11} /> Visual Episode
                                </span>
                              )}
                            </div>
                            <h4 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                              {ep.title}
                            </h4>
                            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                              {ep.summary}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              data-testid={`play-episode-${ep.id}`}
                              onClick={() => {
                                if (isCurrent) {
                                  patchBroadcast((p) => ({ ...p, isPlaying: !p.isPlaying }));
                                } else {
                                  playEpisode(activeShow.id, ep.id, 0, ep.hasVideo);
                                }
                              }}
                              className="h-8 px-3 rounded-lg bg-[var(--text-primary)] text-[var(--bg-primary)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                            >
                              {isCurrent && broadcast.isPlaying ? (
                                <>
                                  <Pause size={13} /> Pause
                                </>
                              ) : (
                                <>
                                  <Play size={13} /> {isCurrent ? 'Resume' : 'Play'}
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => patchBroadcast((p) => toggleQueueEpisode(p, ep.id))}
                              className={`h-8 px-2.5 rounded-lg border text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                inQueue
                                  ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/8'
                                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                              }`}
                            >
                              {inQueue ? <Check size={12} /> : <Plus size={12} />}
                              Queue
                            </button>
                          </div>
                        </div>

                        {/* Interactive Chapters */}
                        {ep.chapters.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
                              Chapters:
                            </span>
                            {ep.chapters.map((ch) => (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => playEpisode(activeShow.id, ep.id, ch.timeSec, ep.hasVideo)}
                                className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                              >
                                <span className="font-mono text-[var(--text-muted)] mr-1">
                                  {formatDurationSeconds(ch.timeSec)}
                                </span>
                                {ch.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Subscriptions & Up Next Queue */
          <div className="max-w-5xl mx-auto px-6 py-5 space-y-6" data-testid="broadcast-subscriptions-panel">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Subscribed Podcasts */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                    Subscribed Shows ({broadcast.followedShowIds.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => patchBroadcast((p) => ({ ...p, activeTab: 'podcasts' }))}
                    className="text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Browse all
                  </button>
                </div>
                {broadcast.shows
                  .filter((s) => broadcast.followedShowIds.includes(s.id))
                  .map((show) => (
                    <div
                      key={show.id}
                      onClick={() =>
                        patchBroadcast((p) => ({
                          ...p,
                          activeShowId: show.id,
                          activeTab: 'podcasts',
                        }))
                      }
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent)] cursor-pointer transition-colors"
                    >
                      <img
                        src={show.coverUrl}
                        alt={show.title}
                        className="w-11 h-11 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                          {show.title}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                          {show.hostName} · {show.episodes.length} episodes
                        </div>
                      </div>
                    </div>
                  ))}
              </div>

              {/* Listening Queue */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                    Up Next Queue ({queuedItems.length})
                  </h3>
                </div>
                {queuedItems.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--text-muted)] py-6 text-center">
                    Add episodes from Podcasts to build your listening &amp; viewing queue.
                  </p>
                ) : (
                  queuedItems.map(({ show, episode }) => (
                    <div
                      key={episode.id}
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)]"
                    >
                      <img
                        src={show.coverUrl}
                        alt={show.title}
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                          {episode.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {show.title} · {formatDurationSeconds(episode.durationSec)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playEpisode(show.id, episode.id, 0, episode.hasVideo)}
                        className="w-7 h-7 rounded-md bg-[var(--text-primary)] text-[var(--bg-primary)] flex items-center justify-center cursor-pointer"
                        title="Play episode"
                      >
                        <Play size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => patchBroadcast((p) => toggleQueueEpisode(p, episode.id))}
                        className="w-7 h-7 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-muted)] flex items-center justify-center cursor-pointer"
                        title="Remove from queue"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Upcoming Live Schedule */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 p-4 space-y-3">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--text-primary)]">
                <CalendarClock size={15} />
                Followed &amp; Scheduled Live Broadcasts
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {broadcast.streams.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      patchBroadcast((p) => ({
                        ...p,
                        activeStreamId: st.id,
                        activeTab: 'live',
                      }))
                    }
                    className="text-left p-3 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] hover:border-rose-500/60 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-rose-500 uppercase">
                      {st.startedLabel}
                    </div>
                    <div className="text-[13px] font-semibold text-[var(--text-primary)] line-clamp-1 mt-0.5">
                      {st.title}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                      {st.hostName}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Persistent Docked Podcast & Visual Show Mini-Player */}
      {nowPlaying && (
        <div
          className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/95 backdrop-blur-md px-5 py-2.5"
          data-testid="podcast-mini-player"
        >
          {videoPreviewOpen && nowPlaying.episode.hasVideo && (
            <div className="max-w-6xl mx-auto mb-2.5 flex items-center justify-between gap-4 p-2.5 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={nowPlaying.episode.videoPreviewUrl || nowPlaying.show.coverUrl}
                  alt={nowPlaying.episode.title}
                  className="w-36 aspect-video rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wide text-amber-300">
                    Visual Podcast Feed
                  </div>
                  <div className="text-[13px] font-semibold text-white truncate">
                    {nowPlaying.episode.title}
                  </div>
                  <div className="text-[11.5px] text-zinc-400">
                    {nowPlaying.show.title} · {nowPlaying.show.hostName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVideoPreviewOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                title="Collapse visual preview"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
            {/* Track Info */}
            <div className="flex items-center gap-3 min-w-0 w-64">
              <img
                src={nowPlaying.show.coverUrl}
                alt={nowPlaying.show.title}
                className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[var(--border-subtle)]"
              />
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                  {nowPlaying.episode.title}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">
                  {nowPlaying.show.title} · EP {nowPlaying.episode.episodeNumber}
                </div>
              </div>
            </div>

            {/* Playback Controls + Scrubber */}
            <div className="flex-1 min-w-[240px] max-w-xl flex flex-col gap-1">
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    patchBroadcast((p) => ({
                      ...p,
                      playbackProgressSec: Math.max(0, p.playbackProgressSec - 15),
                    }))
                  }
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  title="Back 15s"
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  data-testid="mini-player-play-toggle"
                  onClick={() => patchBroadcast((p) => ({ ...p, isPlaying: !p.isPlaying }))}
                  className="w-8 h-8 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] flex items-center justify-center cursor-pointer hover:opacity-90"
                  title={broadcast.isPlaying ? 'Pause' : 'Play'}
                >
                  {broadcast.isPlaying ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    patchBroadcast((p) => ({
                      ...p,
                      playbackProgressSec: Math.min(
                        nowPlaying.episode.durationSec,
                        p.playbackProgressSec + 15
                      ),
                    }))
                  }
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  title="Forward 15s"
                >
                  <RotateCw size={14} />
                </button>
              </div>
              <div className="flex items-center gap-2 text-[10.5px] font-mono text-[var(--text-muted)]">
                <span>{formatDurationSeconds(broadcast.playbackProgressSec)}</span>
                <input
                  type="range"
                  min={0}
                  max={nowPlaying.episode.durationSec}
                  value={Math.min(broadcast.playbackProgressSec, nowPlaying.episode.durationSec)}
                  onChange={(e) =>
                    patchBroadcast((p) => ({
                      ...p,
                      playbackProgressSec: Number(e.target.value),
                    }))
                  }
                  className="flex-1 accent-[var(--accent)] h-1 cursor-pointer"
                />
                <span>{formatDurationSeconds(nowPlaying.episode.durationSec)}</span>
              </div>
            </div>

            {/* Speed & Video Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="mini-player-speed-btn"
                onClick={() =>
                  patchBroadcast((p) => ({
                    ...p,
                    playbackSpeed: cyclePlaybackSpeed(p.playbackSpeed),
                  }))
                }
                className="h-7 px-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[11.5px] font-mono font-medium text-[var(--text-primary)] cursor-pointer"
                title="Playback speed"
              >
                {broadcast.playbackSpeed}x
              </button>
              {nowPlaying.episode.hasVideo && (
                <button
                  type="button"
                  onClick={() => setVideoPreviewOpen((v) => !v)}
                  className={`h-7 px-2.5 rounded-md border text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    videoPreviewOpen
                      ? 'border-amber-500/60 bg-amber-500/12 text-amber-500'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Video size={12} />
                  {videoPreviewOpen ? 'Hide Video' : 'Video'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Go Live Modal */}
      {goLiveOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setGoLiveOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio size={16} className="text-rose-500" />
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Start a Live Broadcast
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGoLiveOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleStartLive} className="space-y-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Stream or Show Title
                </label>
                <input
                  value={newStreamTitle}
                  onChange={(e) => setNewStreamTitle(e.target.value)}
                  placeholder="e.g. Live Design Critique & Open Q&A"
                  className="w-full h-9 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Category
                </label>
                <select
                  value={newStreamCat}
                  onChange={(e) =>
                    setNewStreamCat(e.target.value as Exclude<BroadcastCategory, 'All'>)
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none"
                >
                  {BROADCAST_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Topic Description
                </label>
                <textarea
                  value={newStreamDesc}
                  onChange={(e) => setNewStreamDesc(e.target.value)}
                  rows={2}
                  placeholder="What are you streaming or discussing live?"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newStreamVisualPod}
                  onChange={(e) => setNewStreamVisualPod(e.target.checked)}
                  className="rounded accent-rose-600"
                />
                Record &amp; publish as a Visual Podcast episode after ending
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoLiveOpen(false)}
                  className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] text-[12px] text-[var(--text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-8 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[12px] font-medium cursor-pointer"
                >
                  Go Live Now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
