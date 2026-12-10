import React, { useMemo, useState } from 'react';
import {
  Check,
  Gamepad2,
  Heart,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Search,
  Star,
  Users,
  X,
} from 'lucide-react';
import { GameEntry, GameGenre, GameLayoutMode } from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  filterAndSortGames,
  GameSortMode,
  groupGamesByGenre,
} from '../../engine/communityHubs';
import { uid } from '../../utils/id';

const GENRES: (GameGenre | 'All')[] = [
  'All',
  'Adventure',
  'Strategy',
  'Mystery',
  'Indie RPG',
  'Co-op',
  'Puzzle',
];

const PLATFORMS = ['All', 'Web', 'Desktop', 'Mobile', 'Console'] as const;

export const GamingHubStage: React.FC = () => {
  const { state, updateSocial, showToast } = useWorkspace();
  const social = state.social;

  const [layoutMode, setLayoutMode] = useState<GameLayoutMode>('grouped');
  const [sortMode, setSortMode] = useState<GameSortMode>('newest');
  const [platformFilter, setPlatformFilter] = useState<(typeof PLATFORMS)[number]>('All');
  const [seekingHelpOnly, setSeekingHelpOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Get Involved Modal
  const [involveGame, setInvolveGame] = useState<GameEntry | null>(null);
  const [selectedRole, setSelectedRole] = useState('Playtester');
  const [involveNote, setInvolveNote] = useState('');

  // Add Game Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTagline, setNewTagline] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newGenre, setNewGenre] = useState<GameGenre>('Adventure');
  const [newStudio, setNewStudio] = useState('');
  const [newRoles, setNewRoles] = useState('Playtesters, Sound Designer');
  const [newPlatforms, setNewPlatforms] = useState<('Web' | 'Desktop' | 'Mobile' | 'Console')[]>([
    'Web',
    'Desktop',
  ]);

  const games = social?.games || [];
  const activeGenre = social?.gameGenreFilter || 'All';

  const filteredGames = useMemo(
    () =>
      filterAndSortGames(games, {
        genre: activeGenre,
        platform: platformFilter,
        seekingHelpOnly,
        query: searchQuery,
        sort: sortMode,
      }),
    [games, activeGenre, platformFilter, seekingHelpOnly, searchQuery, sortMode]
  );

  const groupedByGenre = useMemo(() => groupGamesByGenre(filteredGames), [filteredGames]);
  const featuredGame = useMemo(
    () => games.find((g) => g.isFeatured) || games[0] || null,
    [games]
  );
  const newReleases = useMemo(
    () =>
      [...games]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3),
    [games]
  );

  if (!social) return null;

  const toggleLikeGame = (gameId: string) => {
    updateSocial((s) => ({
      ...s,
      games: (s.games || []).map((g) => {
        if (g.id !== gameId) return g;
        const has = g.likedBy.includes(s.currentUserId);
        return {
          ...g,
          likedBy: has
            ? g.likedBy.filter((id) => id !== s.currentUserId)
            : [...g.likedBy, s.currentUserId],
        };
      }),
    }));
  };

  const handleJoinGameProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!involveGame) return;
    updateSocial((s) => ({
      ...s,
      games: (s.games || []).map((g) =>
        g.id === involveGame.id
          ? {
              ...g,
              involvedUserIds: Array.from(new Set([...g.involvedUserIds, s.currentUserId])),
              playersCount: g.playersCount + 1,
            }
          : g
      ),
    }));
    showToast(`Joined ${involveGame.title} as ${selectedRole}`);
    setInvolveNote('');
    setInvolveGame(null);
  };

  const handleAddGame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const entry: GameEntry = {
      id: uid('game'),
      title: newTitle.trim(),
      tagline: newTagline.trim() || 'Community-built indie game open for playtesting.',
      description:
        newDesc.trim() ||
        'Submitted by a Folio OS community builder. Jump into the playtest or volunteer to help craft levels and audio.',
      genre: newGenre,
      platforms: newPlatforms.length > 0 ? newPlatforms : ['Web'],
      accentGradient: 'from-indigo-950 via-slate-900 to-neutral-950',
      creatorId: social.currentUserId,
      studioName: newStudio.trim() || social.users[social.currentUserId]?.displayName || 'Indie Studio',
      releaseStatus: 'New Release',
      seekingHelpRoles: newRoles
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean),
      rating: 5.0,
      playersCount: 1,
      likedBy: [social.currentUserId],
      involvedUserIds: [social.currentUserId],
      tags: [newGenre.toLowerCase(), 'indie', 'community'],
      createdAt: new Date().toISOString(),
    };

    updateSocial((s) => ({
      ...s,
      games: [entry, ...(s.games || [])],
    }));
    setNewTitle('');
    setNewTagline('');
    setNewDesc('');
    setNewStudio('');
    setAddOpen(false);
    showToast(`Published "${entry.title}" to Gaming`);
  };

  const renderGameCard = (game: GameEntry) => {
    const liked = game.likedBy.includes(social.currentUserId);
    const involved = game.involvedUserIds.includes(social.currentUserId);

    return (
      <article
        key={game.id}
        data-testid={`game-card-${game.id}`}
        className="group rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] overflow-hidden flex flex-col transition-colors hover:border-neutral-300 dark:hover:border-[#3A3A46]"
      >
        <div className={`relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br ${game.accentGradient}`}>
          {game.coverUrl ? (
            <img
              src={game.coverUrl}
              alt={game.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-white/80">
              <Gamepad2 className="w-8 h-8 mb-2 opacity-75" />
              <span className="text-sm font-semibold">{game.title}</span>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-white/90 font-medium">
            <span>{game.releaseStatus}</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
              {game.rating.toFixed(1)}
            </span>
          </div>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] text-neutral-500 dark:text-[#8E8E9B]">
              {game.genre} · {game.studioName} · {game.platforms.join(' / ')}
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
              {game.title}
            </h3>
            <p className="text-xs text-neutral-600 dark:text-[#A8A8B6] line-clamp-2 leading-relaxed">
              {game.tagline}
            </p>
            {game.seekingHelpRoles && game.seekingHelpRoles.length > 0 && (
              <p className="pt-1 text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                Seeking: {game.seekingHelpRoles.join(', ')}
              </p>
            )}
          </div>

          <div className="pt-2.5 border-t border-neutral-100 dark:border-[#22222A] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#8E8E9B]">
              <button
                type="button"
                aria-label={`Like ${game.title}`}
                onClick={() => toggleLikeGame(game.id)}
                className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-md transition-colors ${
                  liked
                    ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10'
                    : 'hover:bg-neutral-100 dark:hover:bg-[#232329]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                <span>{game.likedBy.length}</span>
              </button>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3" />
                {game.playersCount.toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              data-testid={`game-involve-${game.id}`}
              onClick={() => {
                setInvolveGame(game);
                setSelectedRole(game.seekingHelpRoles?.[0] || 'Playtester');
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                involved
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-neutral-900 dark:bg-[#252530] text-white dark:text-[#ECECEF] hover:opacity-90'
              }`}
            >
              {involved ? 'Involved ✓' : 'Get Involved'}
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      data-testid="gaming-hub-stage"
      className="flex-1 h-full overflow-y-auto bg-neutral-50/70 dark:bg-[#111113]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-6 pb-20">
        {/* Top New & Featured Games Spotlight */}
        {featuredGame && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
            <div className="lg:col-span-2 relative rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] min-h-[250px] flex flex-col justify-end">
              {featuredGame.coverUrl && (
                <img
                  src={featuredGame.coverUrl}
                  alt={featuredGame.title}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
              <div className="relative p-6 space-y-2.5 max-w-xl">
                <div className="text-xs font-medium text-amber-300">
                  Featured New Release · {featuredGame.genre} · {featuredGame.studioName}
                </div>
                <h1 className="text-2xl font-bold text-white tracking-tight text-balance">
                  {featuredGame.title}
                </h1>
                <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                  {featuredGame.description}
                </p>
                <div className="pt-1 flex items-center flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setInvolveGame(featuredGame);
                      setSelectedRole(featuredGame.seekingHelpRoles?.[0] || 'Playtester');
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shadow-xs hover:opacity-95"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Playtest &amp; Get Involved
                  </button>
                  <button
                    type="button"
                    data-testid="add-game-btn"
                    onClick={() => setAddOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/20 whitespace-nowrap transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Your Game</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Fresh Releases Quick Queue */}
            <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between pb-2.5 border-b border-neutral-100 dark:border-[#23232B]">
                  <h2 className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    Just Landed
                  </h2>
                  <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                    {games.length} titles
                  </span>
                </div>
                <div className="divide-y divide-neutral-100 dark:divide-[#22222A]">
                  {newReleases.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setInvolveGame(g);
                        setSelectedRole(g.seekingHelpRoles?.[0] || 'Playtester');
                      }}
                      className="w-full py-2.5 flex items-center gap-3 text-left hover:opacity-85 transition-opacity"
                    >
                      <div className="w-12 h-10 rounded-lg overflow-hidden bg-neutral-200 dark:bg-[#23232B] shrink-0">
                        {g.coverUrl && (
                          <img
                            src={g.coverUrl}
                            alt={g.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                          {g.title}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-[#8E8E9B] truncate">
                          {g.genre} · {g.releaseStatus}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-neutral-500 shrink-0">
                        ★ {g.rating.toFixed(1)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="w-full py-2 rounded-lg border border-dashed border-neutral-300 dark:border-[#32323F] text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:border-[var(--accent)] transition-colors"
              >
                + Submit Indie Game or Jam Build
              </button>
            </div>
          </section>
        )}

        {/* Filter, Sort & Organization Controls Bar */}
        <section className="space-y-3 pb-3 border-b border-neutral-200/80 dark:border-[#27272E]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Genre Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-neutral-200/70 dark:bg-[#18181D] border border-neutral-200/90 dark:border-[#27272E] overflow-x-auto no-scrollbar">
              {GENRES.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  data-testid={`game-genre-${genre}`}
                  onClick={() =>
                    updateSocial((s) => ({ ...s, gameGenreFilter: genre }), false)
                  }
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    activeGenre === genre
                      ? 'bg-white dark:bg-[#24242D] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                      : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>

            {/* View Organization Switcher: Grouped by Genre | Grid | Compact List */}
            <div
              role="group"
              aria-label="Change game catalog organization"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-200/70 dark:bg-[#18181D] border border-neutral-200/90 dark:border-[#27272E] shrink-0"
            >
              <button
                type="button"
                data-testid="games-layout-grouped"
                onClick={() => setLayoutMode('grouped')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  layoutMode === 'grouped'
                    ? 'bg-white dark:bg-[#24242D] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                    : 'text-neutral-500 dark:text-[#9A9AA6]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>By Genre</span>
              </button>
              <button
                type="button"
                data-testid="games-layout-grid"
                onClick={() => setLayoutMode('grid')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  layoutMode === 'grid'
                    ? 'bg-white dark:bg-[#24242D] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                    : 'text-neutral-500 dark:text-[#9A9AA6]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                data-testid="games-layout-list"
                onClick={() => setLayoutMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  layoutMode === 'list'
                    ? 'bg-white dark:bg-[#24242D] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                    : 'text-neutral-500 dark:text-[#9A9AA6]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search games"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search titles, studios, tags..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#18181D] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            <div className="flex items-center flex-wrap gap-2">
              <select
                aria-label="Filter by platform"
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value as (typeof PLATFORMS)[number])}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#18181D] border border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF]"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p === 'All' ? 'All Platforms' : p}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort games"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as GameSortMode)}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#18181D] border border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF]"
              >
                <option value="newest">Sort: Newest</option>
                <option value="popular">Sort: Most Players</option>
                <option value="top_rated">Sort: Top Rated</option>
              </select>

              <button
                type="button"
                onClick={() => setSeekingHelpOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                  seekingHelpOnly
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                    : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#18181D] text-neutral-600 dark:text-[#9A9AA6]'
                }`}
              >
                {seekingHelpOnly && <Check className="w-3 h-3 text-[var(--accent)]" />}
                <span>Seeking Contributors</span>
              </button>
            </div>
          </div>
        </section>

        {/* Games Catalog Body */}
        {filteredGames.length === 0 ? (
          <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-10 text-center space-y-2">
            <Gamepad2 className="w-7 h-7 mx-auto text-neutral-400" />
            <p className="text-sm font-semibold text-neutral-800 dark:text-[#ECECEF]">
              No games match those filters
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPlatformFilter('All');
                setSeekingHelpOnly(false);
                updateSocial((s) => ({ ...s, gameGenreFilter: 'All' }), false);
              }}
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Reset all filters
            </button>
          </div>
        ) : layoutMode === 'grouped' ? (
          <div className="space-y-8">
            {groupedByGenre.map((group) => (
              <section key={group.genre} className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    {group.genre}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-neutral-400">
                    {group.items.length} {group.items.length === 1 ? 'title' : 'titles'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {group.items.map(renderGameCard)}
                </div>
              </section>
            ))}
          </div>
        ) : layoutMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGames.map(renderGameCard)}
          </div>
        ) : (
          <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] divide-y divide-neutral-100 dark:divide-[#22222A]">
            {filteredGames.map((game) => {
              const involved = game.involvedUserIds.includes(social.currentUserId);
              return (
                <div
                  key={game.id}
                  data-testid={`game-list-row-${game.id}`}
                  className="p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-neutral-50/70 dark:hover:bg-[#1A1A20] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-14 h-10 rounded-lg overflow-hidden bg-neutral-200 dark:bg-[#23232B] shrink-0">
                      {game.coverUrl && (
                        <img
                          src={game.coverUrl}
                          alt={game.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                        {game.title}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-[#8E8E9B] truncate">
                        {game.genre} · {game.studioName} · {game.platforms.join(', ')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 text-xs font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
                    <span>★ {game.rating.toFixed(1)}</span>
                    <span>{game.playersCount.toLocaleString()} players</span>
                    <button
                      type="button"
                      onClick={() => {
                        setInvolveGame(game);
                        setSelectedRole(game.seekingHelpRoles?.[0] || 'Playtester');
                      }}
                      className="px-3 py-1.5 rounded-lg font-sans font-medium bg-neutral-900 dark:bg-[#252530] text-white whitespace-nowrap"
                    >
                      {involved ? 'Involved ✓' : 'Get Involved'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Get Involved / Playtest & Contribute Modal */}
      {involveGame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setInvolveGame(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={`Get involved in ${involveGame.title}`}
            data-testid="game-involve-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleJoinGameProject}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Get Involved · {involveGame.title}
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                  {involveGame.studioName} · {involveGame.genre}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setInvolveGame(null)}
                className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-neutral-600 dark:text-[#B4B4C0]">
              {involveGame.description}
            </p>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1.5">
                How would you like to contribute?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {Array.from(new Set(['Playtester', ...(involveGame.seekingHelpRoles || [])])).map(
                  (role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setSelectedRole(role)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        selectedRole === role
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                          : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6]'
                      }`}
                    >
                      {role}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                Short intro to the creator (optional)
              </label>
              <textarea
                rows={2}
                value={involveNote}
                onChange={(e) => setInvolveNote(e.target.value)}
                placeholder="Share your interest, timezone, or portfolio link..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] resize-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInvolveGame(null)}
                className="px-3 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Join as {selectedRole}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add New Game Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setAddOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Add a Game"
            data-testid="add-game-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddGame}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Add a Game to the Catalog
              </h3>
              <button
                type="button"
                aria-label="Close add game modal"
                onClick={() => setAddOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">Game Title</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Harbor Lantern"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">Genre</label>
                <select
                  value={newGenre}
                  onChange={(e) => setNewGenre(e.target.value as GameGenre)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                >
                  {GENRES.filter((g) => g !== 'All').map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">Tagline</label>
              <input
                type="text"
                value={newTagline}
                onChange={(e) => setNewTagline(e.target.value)}
                placeholder="One-line hook..."
                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">Studio / Creator Name</label>
              <input
                type="text"
                value={newStudio}
                onChange={(e) => setNewStudio(e.target.value)}
                placeholder="e.g. Northwind Collective"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                Platforms
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['Web', 'Desktop', 'Mobile', 'Console'] as const).map((plat) => {
                  const on = newPlatforms.includes(plat);
                  return (
                    <button
                      key={plat}
                      type="button"
                      onClick={() =>
                        setNewPlatforms((prev) =>
                          prev.includes(plat)
                            ? prev.filter((p) => p !== plat)
                            : [...prev, plat]
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs border ${
                        on
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                          : 'border-neutral-200 dark:border-[#27272E] text-neutral-500'
                      }`}
                    >
                      {plat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                Seeking Contributors (comma-separated)
              </label>
              <input
                type="text"
                value={newRoles}
                onChange={(e) => setNewRoles(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">Description</label>
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Tell players and collaborators about the game..."
                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Publish Game
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
