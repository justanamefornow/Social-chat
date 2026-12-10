import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Clock,
  Code2,
  Package,
  Plus,
  Search,
  Send,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import { BoardListing, BoardListingType } from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import { filterBoardListings, toggleBoardVisibleType } from '../../engine/communityHubs';
import { DEFAULT_BOARD_VISIBLE_TYPES } from '../../data/communityHubsSeedData';
import { uid } from '../../utils/id';
import { FluentEmoji } from '../FluentEmoji';
import { UserAvatar } from './UserAvatar';

const MARKET_TYPE_META: Record<
  BoardListingType,
  {
    label: string;
    pluralLabel: string;
    description: string;
    ctaLabel: string;
    icon: React.ReactNode;
  }
> = {
  product: {
    label: 'Goods & Craft',
    pluralLabel: 'Products',
    description: 'Physical goods, prints, sound packs & indie kits',
    ctaLabel: 'Order Item',
    icon: <Package className="w-3.5 h-3.5" />,
  },
  service: {
    label: 'Maker Service',
    pluralLabel: 'Services',
    description: 'App making, design sprints, writing & consulting',
    ctaLabel: 'Book Service',
    icon: <Code2 className="w-3.5 h-3.5" />,
  },
  server_recruiting: {
    label: 'Space Collective',
    pluralLabel: 'Spaces Recruiting',
    description: 'Spaces & studios looking for teammates',
    ctaLabel: 'Collaborate',
    icon: <Users className="w-3.5 h-3.5" />,
  },
  bounty: {
    label: 'Open Bounty',
    pluralLabel: 'Bounties',
    description: 'Scoped paid contributions & open milestones',
    ctaLabel: 'Claim Bounty',
    icon: <Sparkles className="w-3.5 h-3.5" />,
  },
};

const ALL_MARKET_TYPES: BoardListingType[] = [
  'product',
  'service',
  'server_recruiting',
  'bounty',
];

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const hrs = Math.max(1, Math.round(diffMs / 3600000));
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export const PublicBoardStage: React.FC = () => {
  const {
    state,
    updateSocial,
    enterServerWebsite,
    openUserProfile,
    sendChatMessage,
    showToast,
  } = useWorkspace();
  const social = state.social;

  const [activeTab, setActiveTab] = useState<BoardListingType | 'all' | 'saved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');
  const [customizeOpen, setCustomizeOpen] = useState(false);

  // Publish modal state
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [draftType, setDraftType] = useState<BoardListingType>('service');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubtitle, setDraftSubtitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftPrice, setDraftPrice] = useState('');
  const [draftLocation, setDraftLocation] = useState('Remote · Digital delivery');
  const [draftTags, setDraftTags] = useState('');
  const [draftServerId, setDraftServerId] = useState<string>('');

  // Inquiry / order modal state
  const [inquiryListing, setInquiryListing] = useState<BoardListing | null>(null);
  const [inquiryMessage, setInquiryMessage] = useState('');

  if (!social) return null;

  const listings = social.boardListings || [];
  const visibleTypes: BoardListingType[] =
    social.boardVisibleTypes && social.boardVisibleTypes.length > 0
      ? social.boardVisibleTypes
      : DEFAULT_BOARD_VISIBLE_TYPES;

  const effectiveTab: BoardListingType | 'all' | 'saved' =
    activeTab !== 'all' && activeTab !== 'saved' && !visibleTypes.includes(activeTab)
      ? 'all'
      : activeTab;

  const filteredListings = useMemo(
    () =>
      filterBoardListings(listings, {
        visibleTypes,
        activeType: effectiveTab === 'saved' ? 'all' : effectiveTab,
        savedOnlyUserId: effectiveTab === 'saved' ? social.currentUserId : null,
        query: searchQuery,
        sort: sortBy,
      }),
    [listings, visibleTypes, effectiveTab, social.currentUserId, searchQuery, sortBy]
  );

  const savedCount = useMemo(
    () =>
      listings.filter(
        (l) => visibleTypes.includes(l.type) && l.savedBy.includes(social.currentUserId)
      ).length,
    [listings, visibleTypes, social.currentUserId]
  );

  const handleToggleVisibleType = (type: BoardListingType) => {
    const next = toggleBoardVisibleType(visibleTypes, type);
    updateSocial((s) => ({ ...s, boardVisibleTypes: next }), false);
  };

  const handleToggleSave = (listingId: string) => {
    updateSocial((s) => ({
      ...s,
      boardListings: (s.boardListings || []).map((item) => {
        if (item.id !== listingId) return item;
        const already = item.savedBy.includes(s.currentUserId);
        return {
          ...item,
          savedBy: already
            ? item.savedBy.filter((id) => id !== s.currentUserId)
            : [...item.savedBy, s.currentUserId],
        };
      }),
    }));
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim() || !draftDescription.trim()) return;

    const newItem: BoardListing = {
      id: uid('mkt'),
      type: draftType,
      title: draftTitle.trim(),
      subtitle: draftSubtitle.trim() || MARKET_TYPE_META[draftType].label,
      description: draftDescription.trim(),
      priceLabel:
        draftPrice.trim() ||
        (draftType === 'server_recruiting' ? 'Open Collaborator' : 'Contact for rate'),
      authorId: social.currentUserId,
      serverId:
        draftType === 'server_recruiting' && draftServerId ? draftServerId : undefined,
      tags: draftTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 4),
      locationOrDelivery: draftLocation.trim() || 'Remote',
      savedBy: [],
      inquiriesCount: 0,
      createdAt: new Date().toISOString(),
    };

    updateSocial((s) => {
      const prevVisible =
        s.boardVisibleTypes && s.boardVisibleTypes.length > 0
          ? s.boardVisibleTypes
          : DEFAULT_BOARD_VISIBLE_TYPES;
      const ensuredVisible = prevVisible.includes(draftType)
        ? prevVisible
        : [...prevVisible, draftType];
      return {
        ...s,
        boardVisibleTypes: ensuredVisible,
        boardListings: [newItem, ...(s.boardListings || [])],
      };
    });

    setPostModalOpen(false);
    setDraftTitle('');
    setDraftSubtitle('');
    setDraftDescription('');
    setDraftPrice('');
    setDraftTags('');
    setDraftServerId('');
    showToast(`Listed "${newItem.title}" in the Marketplace`);
  };

  const handleSendInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryListing || !inquiryMessage.trim()) return;

    const authorId = inquiryListing.authorId;
    const textBody = `[Marketplace · ${inquiryListing.title}] ${inquiryMessage.trim()}`;

    let targetDmId = Object.values(social.dms).find(
      (dm) =>
        dm.kind === 'dm' &&
        dm.participantIds.includes(social.currentUserId) &&
        dm.participantIds.includes(authorId)
    )?.id;

    if (!targetDmId && authorId !== social.currentUserId) {
      const newDmId = uid('dm');
      targetDmId = newDmId;
      updateSocial((s) => ({
        ...s,
        dms: {
          ...s.dms,
          [newDmId]: {
            id: newDmId,
            kind: 'dm',
            participantIds: [s.currentUserId, authorId],
            unreadCount: 0,
            lastActivityAt: new Date().toISOString(),
          },
        },
      }));
    }

    if (targetDmId) {
      sendChatMessage(targetDmId, { content: textBody, serverId: null });
    }

    updateSocial((s) => ({
      ...s,
      boardListings: (s.boardListings || []).map((item) =>
        item.id === inquiryListing.id
          ? { ...item, inquiriesCount: item.inquiriesCount + 1 }
          : item
      ),
    }));

    const authorName = social.users[authorId]?.displayName || 'the seller';
    setInquiryListing(null);
    setInquiryMessage('');
    showToast(`Message sent to ${authorName}`);
  };

  return (
    <div
      data-testid="public-board-stage"
      className="flex-1 min-h-0 overflow-y-auto bg-[#FAFAF8] dark:bg-[#111113]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 pb-20 space-y-5">
        {/* Communal Marketplace Storefront Header */}
        <header className="flex flex-col gap-4 pb-5 border-b border-neutral-200 dark:border-[#27272E]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-[#9A9AA6]">
                <Store className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Communal Online Collaborative Marketplace</span>
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-[#ECECEF]">
                Marketplace
              </h1>
              <p className="mt-1 text-sm text-neutral-600 dark:text-[#9A9AA6] leading-relaxed">
                Shop small-batch creations, commission app making &amp; design services directly from members, or team up with collaborative Spaces.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="marketplace-saved-bag-btn"
                onClick={() => setActiveTab(effectiveTab === 'saved' ? 'all' : 'saved')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  effectiveTab === 'saved'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                    : 'bg-white dark:bg-[#18181D] border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF] hover:border-neutral-300 dark:hover:border-[#3A3A47]'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Saved</span>
                {savedCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] text-[var(--accent)] font-semibold">
                    {savedCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="board-customize-btn"
                onClick={() => setCustomizeOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  customizeOpen
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                    : 'bg-white dark:bg-[#18181D] border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF] hover:border-neutral-300 dark:hover:border-[#3A3A47]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Customize</span>
              </button>

              <button
                type="button"
                data-testid="new-board-post-btn"
                onClick={() => setPostModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white shadow-xs hover:opacity-95 whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>List Item / Service</span>
              </button>
            </div>
          </div>

          {/* Storefront Search + Category Navigation Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  effectiveTab === 'all'
                    ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113]'
                    : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/60 dark:hover:bg-[#1C1C20]'
                }`}
              >
                All Listings
              </button>
              {visibleTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setActiveTab(type)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    effectiveTab === type
                      ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113]'
                      : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/60 dark:hover:bg-[#1C1C20]'
                  }`}
                >
                  {MARKET_TYPE_META[type].icon}
                  <span>{MARKET_TYPE_META[type].pluralLabel}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search goods, app making, services..."
                  aria-label="Search marketplace"
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#151518] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>

              <div className="inline-flex rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-0.5 shrink-0">
                {(['newest', 'popular'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSortBy(mode)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      sortBy === mode
                        ? 'bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF]'
                        : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                    }`}
                  >
                    {mode === 'newest' ? 'New Arrivals' : 'Popular'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </header>

        {/* Collapsible Customize Marketplace Categories Drawer */}
        {customizeOpen && (
          <section
            aria-label="Customize visible marketplace categories"
            className="rounded-xl bg-white dark:bg-[#151518] border border-neutral-200 dark:border-[#27272E] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Show in your Marketplace
                </h2>
                <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                  Choose which collaborative categories appear in your storefront view.
                </p>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
                {visibleTypes.length} / {ALL_MARKET_TYPES.length} active
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {ALL_MARKET_TYPES.map((type) => {
                const meta = MARKET_TYPE_META[type];
                const enabled = visibleTypes.includes(type);
                const count = listings.filter((l) => l.type === type).length;
                return (
                  <button
                    key={type}
                    type="button"
                    data-testid={`board-toggle-${type}`}
                    aria-pressed={enabled}
                    onClick={() => handleToggleVisibleType(type)}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-left transition-colors ${
                      enabled
                        ? 'bg-[#FAFAF8] dark:bg-[#1C1C20] border-neutral-300 dark:border-[#363642] text-neutral-900 dark:text-[#ECECEF]'
                        : 'bg-transparent border-neutral-200/70 dark:border-[#27272E]/70 text-neutral-400 dark:text-[#666672] hover:border-neutral-300 dark:hover:border-[#32323D]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                        enabled
                          ? 'border-transparent text-white'
                          : 'border-neutral-300 dark:border-[#3A3A47] bg-transparent'
                      }`}
                      style={enabled ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      {enabled && <Check className="w-3 h-3" strokeWidth={2.5} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{meta.pluralLabel}</span>
                        <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672] shrink-0">
                          {count}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-[#9A9AA6] line-clamp-1">
                        {meta.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Storefront 3-Column Product & Service Grid */}
        {filteredListings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 dark:border-[#27272E] bg-white dark:bg-[#151518] p-12 text-center">
            <p className="text-sm font-medium text-neutral-800 dark:text-[#ECECEF]">
              No marketplace listings match your current filters.
            </p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-[#9A9AA6]">
              Enable more categories under Customize, clear your search, or list a new product or service.
            </p>
          </div>
        ) : (
          <div
            data-testid="marketplace-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {filteredListings.map((item) => {
              const author = social.users[item.authorId];
              const server = item.serverId ? social.servers[item.serverId] : null;
              const isSaved = item.savedBy.includes(social.currentUserId);
              const meta = MARKET_TYPE_META[item.type];

              return (
                <article
                  key={item.id}
                  data-testid={`board-card-${item.id}`}
                  data-listing-type={item.type}
                  className="group flex flex-col rounded-xl bg-white dark:bg-[#151518] border border-neutral-200/90 dark:border-[#27272E] overflow-hidden hover:border-neutral-300 dark:hover:border-[#3A3A47] transition-all"
                >
                  {/* Uniform 4:3 Storefront Media Surface */}
                  <div className="relative aspect-[4/3] w-full bg-neutral-100 dark:bg-[#1C1C20] border-b border-neutral-200/80 dark:border-[#27272E] overflow-hidden">
                    {item.coverUrl ? (
                      <img
                        src={item.coverUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-neutral-100 to-neutral-200 dark:from-[#1B1B22] dark:to-[#131317] text-neutral-400">
                        {meta.icon}
                        <span className="text-[11px] font-medium">{meta.label}</span>
                      </div>
                    )}

                    {/* Top-right Save/Bookmark control */}
                    <button
                      type="button"
                      aria-label={isSaved ? 'Remove from saved' : 'Save listing'}
                      onClick={() => handleToggleSave(item.id)}
                      className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-xs transition-colors ${
                        isSaved
                          ? 'bg-neutral-900 text-white dark:bg-[#ECECEF] dark:text-[#111113]'
                          : 'bg-white/85 dark:bg-black/60 text-neutral-700 dark:text-white hover:bg-white dark:hover:bg-black/80'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* Storefront Card Body */}
                  <div className="p-4 flex-1 flex flex-col">
                    {/* Seller Identity + Category Line (Zero Pill Clutter) */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => author && openUserProfile(author.id)}
                        className="flex items-center gap-2 min-w-0 text-left hover:opacity-85"
                      >
                        <UserAvatar user={author} size="xs" showStatus={false} />
                        <span className="text-xs font-medium text-neutral-700 dark:text-[#D4D4DD] truncate">
                          {author?.displayName || 'Community Maker'}
                        </span>
                      </button>

                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6] shrink-0">
                        <span className="text-[var(--accent)]">{meta.icon}</span>
                        <span>{meta.label}</span>
                      </span>
                    </div>

                    {/* Title & Subtitle */}
                    <h3 className="mt-2.5 text-[15px] font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-neutral-500 dark:text-[#9A9AA6] line-clamp-2 leading-relaxed">
                      {item.subtitle}
                    </p>

                    {/* Delivery & Recency */}
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-[#8E8E9B] truncate">
                      <Clock className="w-3 h-3 shrink-0 text-neutral-400" />
                      <span className="truncate">{item.locationOrDelivery}</span>
                      <span className="text-neutral-300 dark:text-[#3A3A47]">·</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatRelative(item.createdAt)}
                      </span>
                    </div>

                    {/* Optional Linked Space Row */}
                    {server && (
                      <div className="mt-3 pt-2.5 border-t border-neutral-100 dark:border-[#222229] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FluentEmoji emoji={server.icon || server.shortCode} size={15} />
                          <span className="text-xs font-medium text-neutral-800 dark:text-[#ECECEF] truncate">
                            {server.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          data-testid={`board-open-space-${server.id}`}
                          onClick={() => enterServerWebsite(server.id)}
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
                        >
                          <span>Visit Space</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    {/* Aligned Bottom Pricing & Action Row */}
                    <div className="mt-auto pt-3.5">
                      <div className="pt-3 border-t border-neutral-200/80 dark:border-[#27272E] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-mono tabular-nums font-bold text-neutral-900 dark:text-[#ECECEF] truncate">
                            {item.priceLabel}
                          </div>
                          <div className="text-[10.5px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                            {item.inquiriesCount}{' '}
                            {item.inquiriesCount === 1 ? 'inquiry' : 'inquiries'}
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid={`board-inquire-${item.id}`}
                          onClick={() => {
                            setInquiryListing(item);
                            setInquiryMessage('');
                          }}
                          className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                        >
                          {meta.ctaLabel}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* List Item or Service Modal */}
      {postModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setPostModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="List on Marketplace"
            data-testid="new-board-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
                List on Marketplace
              </h2>
              <button
                type="button"
                aria-label="Close listing modal"
                onClick={() => setPostModalOpen(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-3.5">
              <div>
                <span className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] mb-1.5">
                  Listing Type
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {ALL_MARKET_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDraftType(type)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                        draftType === type
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                          : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-50 dark:hover:bg-[#232329]'
                      }`}
                    >
                      {MARKET_TYPE_META[type].icon}
                      <span>{MARKET_TYPE_META[type].label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder={
                    draftType === 'service'
                      ? 'e.g. Custom React & Mobile App Build Sprint'
                      : draftType === 'server_recruiting'
                      ? 'e.g. Looking for 2 Narrative Designers for Our Space'
                      : 'e.g. Hand-Machined Aluminum Desk Dock'
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] mb-1">
                    Short Tagline / Offer
                  </label>
                  <input
                    type="text"
                    value={draftSubtitle}
                    onChange={(e) => setDraftSubtitle(e.target.value)}
                    placeholder="e.g. Fixed-scope 2-week sprint"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] mb-1">
                    Price or Rate
                  </label>
                  <input
                    type="text"
                    value={draftPrice}
                    onChange={(e) => setDraftPrice(e.target.value)}
                    placeholder="e.g. $120 · $85/hr · Rev-Share"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                  />
                </div>
              </div>

              {draftType === 'server_recruiting' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] mb-1">
                    Link a Space / Server
                  </label>
                  <select
                    value={draftServerId}
                    onChange={(e) => setDraftServerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                  >
                    <option value="">No Space linked</option>
                    {social.serverOrder.map((sid) => {
                      const srv = social.servers[sid];
                      if (!srv) return null;
                      return (
                        <option key={sid} value={sid}>
                          {srv.name}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  placeholder="Share what you made, deliverables, turnaround time, or how you collaborate..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] mb-1">
                    Shipping / Delivery
                  </label>
                  <input
                    type="text"
                    value={draftLocation}
                    onChange={(e) => setDraftLocation(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={draftTags}
                    onChange={(e) => setDraftTags(e.target.value)}
                    placeholder="apps, design, craft"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPostModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Publish to Marketplace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Direct Order / Service Inquiry Modal */}
      {inquiryListing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setInquiryListing(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Send marketplace inquiry"
            data-testid="marketplace-inquiry-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-[var(--accent)] font-semibold">
                  {inquiryListing.priceLabel}
                </div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] mt-0.5">
                  {inquiryListing.title}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                  Sent directly to {social.users[inquiryListing.authorId]?.displayName || 'the seller'} in Chats.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close inquiry modal"
                onClick={() => setInquiryListing(null)}
                className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendInquiry} className="space-y-3">
              <textarea
                rows={4}
                autoFocus
                required
                value={inquiryMessage}
                onChange={(e) => setInquiryMessage(e.target.value)}
                placeholder="Share what you're looking to commission, ask about customization, or place your order..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInquiryListing(null)}
                  className="px-3 py-1.5 text-xs rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Message</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
