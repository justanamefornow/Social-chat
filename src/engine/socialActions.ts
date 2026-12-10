import {
  Block,
  ChannelType,
  ChatMessage,
  ForumPost,
  Page,
  Server,
  ServerChannel,
  SocialState,
  WorkspaceState,
} from '../types/workspace';
import { createSeededSocialBundle } from '../data/socialSeedData';
import {
  createDefaultAboutTrajectory,
  createSeededFeedPosts,
  createSeededLearningState,
  createSeededStatuses,
} from '../data/learningSeedData';
import {
  createSeededBoardListings,
  createSeededGames,
  createSeededJobsHub,
  createSeededPoliticalMeasures,
  DEFAULT_BOARD_VISIBLE_TYPES,
} from '../data/communityHubsSeedData';
import { createSeededNetworkingState } from '../data/networkingSeedData';
import {
  createSeededBroadcastState,
  createSeededDemocracyState,
} from '../data/broadcastDemocracySeedData';
import { RandomMatchPersona } from './randomMatch';
import { cloneDeep, uid } from '../utils/id';

export function formatRelativeTime(iso: string, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function canEditServerWebsite(server: Server | undefined, userId: string): boolean {
  if (!server) return false;
  if (server.ownerId === userId) return true;
  const roleIds = server.memberRoles[userId] || [];
  return server.roles.some(
    (r) =>
      roleIds.includes(r.id) &&
      (r.permissions.includes('ADMIN') || r.permissions.includes('EDIT_SERVER_WEBSITE'))
  );
}

/**
 * Updates a user's unified Status/Bio text and records a timestamped Status History entry.
 */
export function recordUserStatus(
  user: import('../types/workspace').UserProfile,
  nextStatus: string,
  nowIso: string = new Date().toISOString()
): import('../types/workspace').UserProfile {
  const trimmed = nextStatus.trim();
  const prevHistory = user.statusHistory || [];
  let nextHistory = prevHistory;
  if (trimmed) {
    // Deduplicate identical consecutive status so history stays crisp
    const deduped = prevHistory.filter((h) => h.text.trim() !== trimmed);
    nextHistory = [{ id: uid('sthist'), text: trimmed, createdAt: nowIso }, ...deduped].slice(0, 25);
  }
  return {
    ...user,
    customStatus: trimmed,
    statusHistory: nextHistory,
  };
}

export function deleteStatusHistoryEntry(
  user: import('../types/workspace').UserProfile,
  entryId: string
): import('../types/workspace').UserProfile {
  return {
    ...user,
    statusHistory: (user.statusHistory || []).filter((h) => h.id !== entryId),
  };
}

export function ensureSocialInitialized(state: WorkspaceState): WorkspaceState {
  if (state.social && state.social.users && state.social.servers) {
    let nextSocial = state.social;
    let nextPages = state.pages;
    const seedBundle = createSeededSocialBundle();

    if (!nextSocial.forumPosts) {
      const servers = { ...nextSocial.servers };
      const atelier = servers['srv_atelier'];
      if (atelier && !atelier.channels.some((c) => c.type === 'democratic')) {
        const seedCh = seedBundle.social.servers['srv_atelier']?.channels.find((c) => c.type === 'democratic');
        if (seedCh) {
          servers['srv_atelier'] = {
            ...atelier,
            channels: [...atelier.channels, seedCh],
          };
        }
      }
      nextSocial = {
        ...nextSocial,
        servers,
        forumPosts: seedBundle.social.forumPosts,
      };
    }

    // Hydrate 6-discipline Learning state, Server Websites, EDIT_SERVER_WEBSITE permission, and Public Deliberative flags
    const seedLearning = createSeededLearningState();
    let learning = nextSocial.learning || seedLearning;
    if (learning.disciplines.length < seedLearning.disciplines.length) {
      const existingDiscIds = new Set(learning.disciplines.map((d) => d.id));
      const existingItemIds = new Set(learning.items.map((i) => i.id));
      learning = {
        ...learning,
        disciplines: [
          ...learning.disciplines,
          ...seedLearning.disciplines.filter((d) => !existingDiscIds.has(d.id)),
        ],
        items: [
          ...learning.items,
          ...seedLearning.items.filter((i) => !existingItemIds.has(i.id)),
        ],
      };
    }

    const upgradedServers: Record<string, Server> = {};
    let pagesChanged = false;
    const workingPages = { ...nextPages };

    for (const [id, srv] of Object.entries(nextSocial.servers)) {
      const seedSrv = seedBundle.social.servers[id];
      const websitePageId = srv.websitePageId || seedSrv?.websitePageId || `page_${id}_website`;

      if (!workingPages[websitePageId]) {
        pagesChanged = true;
        if (seedBundle.serverPages[websitePageId]) {
          workingPages[websitePageId] = seedBundle.serverPages[websitePageId];
        } else {
          const now = new Date().toISOString();
          workingPages[websitePageId] = {
            id: websitePageId,
            title: srv.name,
            icon: srv.icon || '🌐',
            cover: srv.banner || '',
            coverPosition: 50,
            parentId: null,
            spaceId: id,
            isFavorite: false,
            isTrashed: false,
            isPublic: true,
            style: { font: 'sans', smallText: false, fullWidth: true, locked: false },
            propertyValues: {},
            createdAt: now,
            updatedAt: now,
            blocks: [
              {
                id: uid('blk'),
                type: 'heading_2',
                parentId: websitePageId,
                content: `About ${srv.name}`,
                properties: {},
                children: [],
              },
              {
                id: uid('blk'),
                type: 'paragraph',
                parentId: websitePageId,
                content: srv.description || 'Collaborative public website built with Folio OS.',
                properties: {},
                children: [],
              },
            ],
          };
        }
      }

      const upgradedRoles = srv.roles.map((r) => {
        if (
          (r.permissions.includes('ADMIN') || r.permissions.includes('MANAGE_WORKSPACES')) &&
          !r.permissions.includes('EDIT_SERVER_WEBSITE')
        ) {
          return { ...r, permissions: [...r.permissions, 'EDIT_SERVER_WEBSITE' as const] };
        }
        return r;
      });

      const upgradedChannels = srv.channels.map((ch) =>
        ch.type === 'democratic' && ch.isPublic === undefined ? { ...ch, isPublic: true } : ch
      );

      upgradedServers[id] = {
        isPublicAccount: true,
        handle: srv.handle || srv.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
        followerIds: srv.followerIds || Object.keys(srv.memberRoles || {}),
        ...srv,
        websitePageId,
        websiteTagline: srv.websiteTagline ?? seedSrv?.websiteTagline ?? srv.description,
        websitePublished: srv.websitePublished ?? true,
        roles: upgradedRoles,
        channels: upgradedChannels,
      };
    }

    if (pagesChanged) {
      nextPages = workingPages;
    }

    if (!learning.comments || !learning.learnerMetrics) {
      learning = {
        ...learning,
        comments: learning.comments || seedLearning.comments || {},
        learnerMetrics: learning.learnerMetrics || seedLearning.learnerMetrics,
        selectedSubjects:
          learning.selectedSubjects !== undefined
            ? learning.selectedSubjects
            : seedLearning.selectedSubjects,
      };
    }

    const upgradedUsers: Record<string, import('../types/workspace').UserProfile> = { ...nextSocial.users };
    const me = upgradedUsers[nextSocial.currentUserId];
    if (me && !me.statusHistory) {
      const now = Date.now();
      upgradedUsers[nextSocial.currentUserId] = {
        ...me,
        statusHistory: [
          ...(me.customStatus
            ? [{ id: 'sthist_seed_1', text: me.customStatus, createdAt: new Date(now - 3600_000).toISOString() }]
            : []),
          {
            id: 'sthist_seed_2',
            text: '📚 Deep reading on local-first architecture & epistemology',
            createdAt: new Date(now - 22 * 3600_000).toISOString(),
          },
          {
            id: 'sthist_seed_3',
            text: '🎨 Sketching 3D cosmos graphs & Swiss grids',
            createdAt: new Date(now - 48 * 3600_000).toISOString(),
          },
        ],
      };
    }

    const seededFeedPosts = createSeededFeedPosts();
    const existingFeedPosts = nextSocial.feedPosts || [];
    const existingFeedIds = new Set(existingFeedPosts.map((fp) => fp.id));
    const missingMediaSeeds = seededFeedPosts.filter(
      (fp) =>
        !existingFeedIds.has(fp.id) &&
        (fp.mediaType === 'short' ||
          fp.mediaType === 'video' ||
          fp.id.startsWith('fpost_pin_'))
    );
    const mergedFeedPosts =
      existingFeedPosts.length === 0
        ? seededFeedPosts
        : missingMediaSeeds.length > 0
        ? [...existingFeedPosts, ...missingMediaSeeds]
        : existingFeedPosts;

    nextSocial = {
      ...nextSocial,
      users: upgradedUsers,
      servers: upgradedServers,
      feedPosts: mergedFeedPosts,
      statuses: nextSocial.statuses || createSeededStatuses(),
      learning,
      aboutTrajectory: nextSocial.aboutTrajectory || createDefaultAboutTrajectory(),
      activeServerProfileId: nextSocial.activeServerProfileId ?? null,
      activeServerView: nextSocial.activeServerView || 'channel',
      feedFilter:
        nextSocial.feedFilter &&
        nextSocial.feedFilter !== 'statuses' &&
        nextSocial.feedFilter !== 'videos' &&
        nextSocial.feedFilter !== 'deliberative'
          ? nextSocial.feedFilter
          : 'all',
      feedTagFilter: nextSocial.feedTagFilter ?? null,
      pollsViewMode: 'commentary',
      politicalScopeFilter: nextSocial.politicalScopeFilter || 'all',
      politicalMeasures:
        nextSocial.politicalMeasures && nextSocial.politicalMeasures.length > 0
          ? nextSocial.politicalMeasures
          : createSeededPoliticalMeasures(),
      politicalDelegates: nextSocial.politicalDelegates || {},
      broadcast: nextSocial.broadcast
        ? {
            ...createSeededBroadcastState(),
            ...nextSocial.broadcast,
            streams:
              nextSocial.broadcast.streams && nextSocial.broadcast.streams.length > 0
                ? nextSocial.broadcast.streams
                : createSeededBroadcastState().streams,
            shows:
              nextSocial.broadcast.shows && nextSocial.broadcast.shows.length > 0
                ? nextSocial.broadcast.shows
                : createSeededBroadcastState().shows,
          }
        : createSeededBroadcastState(),
      democracy: nextSocial.democracy
        ? {
            ...createSeededDemocracyState(),
            ...nextSocial.democracy,
            parties:
              nextSocial.democracy.parties && nextSocial.democracy.parties.length > 0
                ? nextSocial.democracy.parties
                : createSeededDemocracyState().parties,
            policyItems:
              nextSocial.democracy.policyItems && nextSocial.democracy.policyItems.length > 0
                ? nextSocial.democracy.policyItems
                : createSeededDemocracyState().policyItems,
            threads:
              nextSocial.democracy.threads && nextSocial.democracy.threads.length > 0
                ? nextSocial.democracy.threads
                : createSeededDemocracyState().threads,
          }
        : createSeededDemocracyState(),
      games:
        nextSocial.games && nextSocial.games.length > 0
          ? nextSocial.games
          : createSeededGames(),
      gameGenreFilter: nextSocial.gameGenreFilter || 'All',
      boardListings: (() => {
        const seeded = createSeededBoardListings();
        const prev = nextSocial.boardListings || [];
        if (prev.length === 0) return seeded;
        const existingIds = new Set(prev.map((item) => item.id));
        const missing = seeded.filter((item) => !existingIds.has(item.id));
        return missing.length > 0 ? [...prev, ...missing] : prev;
      })(),
      boardVisibleTypes:
        nextSocial.boardVisibleTypes && nextSocial.boardVisibleTypes.length > 0
          ? nextSocial.boardVisibleTypes
          : DEFAULT_BOARD_VISIBLE_TYPES,
      networking: nextSocial.networking
        ? {
            ...createSeededNetworkingState(),
            ...nextSocial.networking,
            profiles:
              nextSocial.networking.profiles && nextSocial.networking.profiles.length > 0
                ? nextSocial.networking.profiles
                : createSeededNetworkingState().profiles,
          }
        : createSeededNetworkingState(),
      jobsHub: (() => {
        const seedHub = createSeededJobsHub();
        const prev = nextSocial.jobsHub;
        if (!prev) return seedHub;
        const seedCardMap = new Map(seedHub.cards.map((c) => [c.id, c]));
        const existingCardIds = new Set(prev.cards.map((c) => c.id));
        const upgradedCards = [
          ...prev.cards.map((c) => {
            const sc = seedCardMap.get(c.id);
            return {
              ...c,
              industry: c.industry || sc?.industry || 'Design & Product',
              experienceLevel: c.experienceLevel || sc?.experienceLevel || 'Mid-Level',
              hoursPerWeek: c.hoursPerWeek || sc?.hoursPerWeek || 15,
            };
          }),
          ...seedHub.cards.filter((sc) => !existingCardIds.has(sc.id)),
        ];
        return {
          ...prev,
          cards: upgradedCards,
          preferences: prev.preferences || seedHub.preferences,
          contracts: prev.contracts && prev.contracts.length > 0 ? prev.contracts : seedHub.contracts,
          activeContractId: prev.activeContractId ?? seedHub.activeContractId,
          weeklyAvailability: prev.weeklyAvailability || seedHub.weeklyAvailability,
          selectedTags: prev.selectedTags !== undefined ? prev.selectedTags : seedHub.selectedTags,
        };
      })(),
    };

    return {
      ...state,
      pages: nextPages,
      settings: {
        sidebarWidth: 256,
        exportIncludeSocial: true,
        emojiAnimation: 'always',
        ...state.settings,
      },
      social: nextSocial,
    };
  }
  const bundle = createSeededSocialBundle();
  return {
    ...state,
    version: Math.max(2, state.version || 1),
    pages: {
      ...bundle.serverPages,
      ...state.pages,
    },
    databases: {
      ...bundle.serverDatabases,
      ...state.databases,
    },
    settings: {
      sidebarWidth: 256,
      exportIncludeSocial: true,
      emojiAnimation: 'always',
      ...state.settings,
    },
    social: bundle.social,
  };
}

export function getTotalUnreadCount(social?: SocialState): number {
  if (!social) return 0;
  let total = 0;
  for (const dm of Object.values(social.dms)) {
    total += dm.unreadCount || 0;
  }
  for (const srv of Object.values(social.servers)) {
    for (const ch of srv.channels) {
      total += ch.unreadCount || 0;
    }
  }
  return total;
}

export function getServerUnreadCount(server: Server): number {
  return server.channels.reduce((sum, ch) => sum + (ch.unreadCount || 0), 0);
}

export function getDmUnreadCount(social?: SocialState): number {
  if (!social) return 0;
  return Object.values(social.dms).reduce((sum, dm) => sum + (dm.unreadCount || 0), 0);
}

/**
 * Cross-Boundary Bridge (Private -> Server):
 * Publishes a copy of a Private OS page (including embedded databases if any)
 * as a subpage inside a Server's 📄 Workspace Channel.
 */
export function publishPageToServerChannel(
  prevState: WorkspaceState,
  pageId: string,
  serverId: string,
  channelId: string
): { state: WorkspaceState; publishedPageId: string | null } {
  const srcPage = prevState.pages[pageId];
  const server = prevState.social?.servers[serverId];
  const channel = server?.channels.find((c) => c.id === channelId && c.type === 'workspace');
  if (!srcPage || !server || !channel || !channel.rootPageId) {
    return { state: prevState, publishedPageId: null };
  }

  const next = cloneDeep(prevState);
  const newId = uid('page');
  const now = new Date().toISOString();

  const cloneBlocks = (blocks: Block[], parentId: string): Block[] =>
    blocks.map((b) => {
      const bid = uid('blk');
      return {
        ...b,
        id: bid,
        parentId,
        children: cloneBlocks(b.children || [], bid),
      };
    });

  const publishedPage: Page = {
    ...cloneDeep(srcPage),
    id: newId,
    parentId: channel.rootPageId,
    spaceId: serverId,
    isFavorite: false,
    isTrashed: false,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    blocks: cloneBlocks(srcPage.blocks, newId),
  };

  next.pages[newId] = publishedPage;

  // Also append a child_page link inside the channel's root page so it is immediately discoverable
  const rootPage = next.pages[channel.rootPageId];
  if (rootPage) {
    rootPage.blocks.push({
      id: uid('blk'),
      type: 'child_page',
      parentId: rootPage.id,
      content: publishedPage.title,
      properties: { childPageId: newId },
      children: [],
    });
    rootPage.updatedAt = now;
  }

  return { state: next, publishedPageId: newId };
}

/**
 * Cross-Boundary Bridge (Social -> Private OS or Server Workspace):
 * Saves a chat message, embed, or attachment as clean blocks inside a Workspace page.
 */
export function saveMessageToWorkspace(
  prevState: WorkspaceState,
  message: ChatMessage,
  targetPageId?: string
): { state: WorkspaceState; targetPageTitle: string } {
  const next = cloneDeep(prevState);
  const privateRoot =
    next.pageOrder.find((id) => next.pages[id] && !next.pages[id].isTrashed && !next.pages[id].spaceId) ||
    Object.values(next.pages).find((p) => !p.isTrashed && !p.databaseId && !p.spaceId)?.id;

  const pageId =
    (targetPageId && next.pages[targetPageId] && !next.pages[targetPageId].isTrashed
      ? targetPageId
      : next.pages[next.activePageId] && !next.pages[next.activePageId].spaceId
      ? next.activePageId
      : privateRoot) || next.activePageId;

  const targetPage = next.pages[pageId];
  if (!targetPage) return { state: prevState, targetPageTitle: '' };

  const author = next.social?.users[message.authorId];
  const authorLabel = author ? `${author.displayName} (@${author.handle})` : 'Saved Message';
  const summaryText =
    message.content ||
    message.embeds?.[0]?.title ||
    message.attachments?.[0]?.name ||
    'Saved media clip';

  const newBlocks: Block[] = [
    {
      id: uid('blk'),
      type: 'callout',
      parentId: targetPage.id,
      content: `<strong>${authorLabel}:</strong> ${summaryText}`,
      properties: { icon: '💬', bgColor: 'gray' },
      children: [],
    },
  ];

  for (const att of message.attachments || []) {
    if (att.type === 'image' || att.type === 'gif') {
      newBlocks.push({
        id: uid('blk'),
        type: 'image',
        parentId: targetPage.id,
        content: '',
        properties: { url: att.url, caption: att.name, widthPercent: 70 },
        children: [],
      });
    } else if (att.type === 'video') {
      newBlocks.push({
        id: uid('blk'),
        type: 'media',
        parentId: targetPage.id,
        content: '',
        properties: { url: att.url, mediaKind: 'video', fileName: att.name },
        children: [],
      });
    }
  }

  targetPage.blocks.push(...newBlocks);
  targetPage.updatedAt = new Date().toISOString();

  // Mark message saved
  const list = next.social?.messages[message.conversationId];
  if (list) {
    const found = list.find((m) => m.id === message.id);
    if (found) found.savedToWorkspace = true;
  }

  return { state: next, targetPageTitle: targetPage.title || 'Untitled' };
}

export function saveMediaPostToWorkspace(
  prevState: WorkspaceState,
  item: { title: string; caption: string; mediaUrl: string; mediaType: 'image' | 'gif' | 'video'; authorName: string },
  targetPageId?: string
): { state: WorkspaceState; targetPageTitle: string } {
  const next = cloneDeep(prevState);
  const privateRoot =
    next.pageOrder.find((id) => next.pages[id] && !next.pages[id].isTrashed && !next.pages[id].spaceId) ||
    next.activePageId;
  const pageId = targetPageId && next.pages[targetPageId] ? targetPageId : privateRoot;
  const targetPage = next.pages[pageId];
  if (!targetPage) return { state: prevState, targetPageTitle: '' };

  if (item.mediaType === 'video') {
    targetPage.blocks.push({
      id: uid('blk'),
      type: 'media',
      parentId: targetPage.id,
      content: '',
      properties: { url: item.mediaUrl, mediaKind: 'video', fileName: item.title },
      children: [],
    });
  } else {
    targetPage.blocks.push({
      id: uid('blk'),
      type: 'image',
      parentId: targetPage.id,
      content: '',
      properties: {
        url: item.mediaUrl,
        caption: `${item.title} — ${item.caption} (via ${item.authorName})`,
        widthPercent: 75,
      },
      children: [],
    });
  }
  targetPage.updatedAt = new Date().toISOString();
  return { state: next, targetPageTitle: targetPage.title || 'Untitled' };
}

export function saveForumPostToWorkspace(
  prevState: WorkspaceState,
  post: ForumPost,
  targetPageId?: string
): { state: WorkspaceState; targetPageTitle: string } {
  const next = cloneDeep(prevState);
  const privateRoot =
    next.pageOrder.find((id) => next.pages[id] && !next.pages[id].isTrashed && !next.pages[id].spaceId) ||
    Object.values(next.pages).find((p) => !p.isTrashed && !p.databaseId && !p.spaceId)?.id ||
    next.activePageId;

  const pageId =
    targetPageId && next.pages[targetPageId] && !next.pages[targetPageId].isTrashed
      ? targetPageId
      : privateRoot;
  const targetPage = next.pages[pageId];
  if (!targetPage) return { state: prevState, targetPageTitle: '' };

  const author = next.social?.users[post.authorId];
  const authorLabel = author ? `${author.displayName} (@${author.handle})` : 'Community Member';
  const score = (post.upvotes?.length || 0) - (post.downvotes?.length || 0);

  targetPage.blocks.push({
    id: uid('blk'),
    type: 'callout',
    parentId: targetPage.id,
    content: `<strong>[${post.flair || 'Post'}] ${post.title}</strong> — by ${authorLabel} (${score} votes)<br/>${post.content}`,
    properties: { icon: '🗳️', bgColor: 'blue' },
    children: [],
  });

  if (post.mediaUrl && (post.mediaType === 'image' || post.mediaType === 'gif')) {
    targetPage.blocks.push({
      id: uid('blk'),
      type: 'image',
      parentId: targetPage.id,
      content: '',
      properties: { url: post.mediaUrl, caption: post.title, widthPercent: 75 },
      children: [],
    });
  }

  targetPage.updatedAt = new Date().toISOString();

  const chPosts = next.social?.forumPosts?.[post.channelId];
  if (chPosts) {
    const found = chPosts.find((p) => p.id === post.id);
    if (found) found.savedToWorkspace = true;
  }

  return { state: next, targetPageTitle: targetPage.title || 'Untitled' };
}

export function addStrangerToFriendsAndDm(
  prevState: WorkspaceState,
  persona: RandomMatchPersona,
  transcript: { sender: 'me' | 'stranger'; content: string; createdAt: string }[]
): { state: WorkspaceState; dmId: string } {
  const next = cloneDeep(prevState);
  if (!next.social) return { state: prevState, dmId: '' };

  const meId = next.social.currentUserId;
  const strangerId = persona.id;

  if (!next.social.users[strangerId]) {
    next.social.users[strangerId] = {
      id: strangerId,
      displayName: persona.displayName,
      handle: persona.handle,
      avatar: persona.avatarUrl || '',
      banner: persona.avatarBg,
      status: 'online',
      customStatus: persona.location,
      bio: persona.bio,
      pinnedPageIds: [],
      posts: [],
      videos: [],
      friendIds: [meId],
    };
  }

  const meProfile = next.social.users[meId];
  if (meProfile && !meProfile.friendIds.includes(strangerId)) {
    meProfile.friendIds.push(strangerId);
  }

  // Reuse existing DM if already created
  const existingDm = Object.values(next.social.dms).find(
    (d) =>
      d.kind === 'dm' &&
      d.participantIds.includes(meId) &&
      d.participantIds.includes(strangerId)
  );

  const dmId = existingDm?.id || `dm_${strangerId}`;
  const now = new Date().toISOString();

  if (!existingDm) {
    next.social.dms[dmId] = {
      id: dmId,
      kind: 'dm',
      participantIds: [meId, strangerId],
      unreadCount: 0,
      lastActivityAt: now,
    };
  } else {
    existingDm.lastActivityAt = now;
  }

  const importedMessages: ChatMessage[] = transcript.map((m) => ({
    id: uid('msg'),
    conversationId: dmId,
    authorId: m.sender === 'me' ? meId : strangerId,
    content: m.content,
    createdAt: m.createdAt,
    reactions: [],
    attachments: [],
  }));

  next.social.messages[dmId] = [
    ...(next.social.messages[dmId] || []),
    ...(importedMessages.length > 0
      ? importedMessages
      : [
          {
            id: uid('msg'),
            conversationId: dmId,
            authorId: strangerId,
            content: `Awesome connecting with you from Random Match! Let's keep the conversation going here.`,
            createdAt: now,
            reactions: [],
            attachments: [],
          },
        ]),
  ];

  next.social.activeSpace = 'dm';
  next.social.dmSubView = 'chat';
  next.social.activeDmId = dmId;
  next.social.socialModeActive = true;

  return { state: next, dmId };
}

export function createNewServer(
  prevState: WorkspaceState,
  opts: { name: string; icon?: string; accentColor?: string; description?: string }
): { state: WorkspaceState; serverId: string } {
  const next = cloneDeep(prevState);
  if (!next.social) return { state: prevState, serverId: '' };

  const serverId = uid('srv');
  const now = new Date().toISOString();
  const shortCode = opts.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'SP';

  const catChatId = uid('cat');
  const catWsId = uid('cat');
  const catMediaId = uid('cat');
  const catVoiceId = uid('cat');

  const chGeneralId = uid('ch');
  const chWikiId = uid('ch');
  const chMediaId = uid('ch');
  const chVoiceId = uid('ch');

  const rootWikiPageId = uid('page');
  const scratchpadPageId = uid('page');

  next.pages[rootWikiPageId] = {
    id: rootWikiPageId,
    title: `${opts.name} Wiki`,
    icon: opts.icon || '📄',
    cover: '',
    coverPosition: 50,
    parentId: null,
    spaceId: serverId,
    isFavorite: false,
    isTrashed: false,
    isPublic: true,
    style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
    propertyValues: {},
    createdAt: now,
    updatedAt: now,
    blocks: [
      {
        id: uid('blk'),
        type: 'paragraph',
        parentId: rootWikiPageId,
        content: `Shared Folio OS workspace for <strong>${opts.name}</strong>. Type <code>/</code> to add blocks or relational databases.`,
        properties: {},
        children: [],
      },
    ],
  };

  next.pages[scratchpadPageId] = {
    id: scratchpadPageId,
    title: 'Huddle Scratchpad',
    icon: '🗒️',
    cover: '',
    coverPosition: 50,
    parentId: null,
    spaceId: serverId,
    isFavorite: false,
    isTrashed: false,
    isPublic: true,
    style: { font: 'sans', smallText: true, fullWidth: true, locked: false },
    propertyValues: {},
    createdAt: now,
    updatedAt: now,
    blocks: [
      {
        id: uid('blk'),
        type: 'todo',
        parentId: scratchpadPageId,
        content: 'Capture meeting action items here',
        properties: { checked: false },
        children: [],
      },
    ],
  };

  const websitePageId = uid('page');
  next.pages[websitePageId] = {
    id: websitePageId,
    title: opts.name.trim() || 'New Space',
    icon: opts.icon || '✦',
    cover: `linear-gradient(135deg, #18181b 0%, ${opts.accentColor || '#2563eb'} 100%)`,
    coverPosition: 50,
    parentId: null,
    spaceId: serverId,
    isFavorite: false,
    isTrashed: false,
    isPublic: true,
    style: { font: 'sans', smallText: false, fullWidth: true, locked: false },
    propertyValues: {},
    createdAt: now,
    updatedAt: now,
    blocks: [
      {
        id: uid('blk'),
        type: 'callout',
        parentId: websitePageId,
        content: `<strong>Welcome to ${opts.name.trim() || 'New Space'}</strong> — ${opts.description || 'Our collaboratively built public home.'}`,
        properties: { icon: opts.icon || '✦', bgColor: 'blue' },
        children: [],
      },
      {
        id: uid('blk'),
        type: 'paragraph',
        parentId: websitePageId,
        content: 'Toggle Edit Website above to shape this server homepage using Folio OS Markdown blocks, columns, and embedded databases.',
        properties: {},
        children: [],
      },
    ],
  };

  const adminRoleId = uid('role');
  const memberRoleId = uid('role');
  const currentUserId = next.social.currentUserId;

  next.social.servers[serverId] = {
    id: serverId,
    name: opts.name.trim() || 'New Space',
    shortCode,
    handle: (opts.name.trim() || 'new_space').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'space',
    isPublicAccount: true,
    followerIds: [currentUserId],
    websitePageId,
    websiteTagline: opts.description || 'Collaborative community space & public front page.',
    websitePublished: true,
    icon: opts.icon || '✦',
    accentColor: opts.accentColor || '#2563eb',
    banner: `linear-gradient(135deg, #18181b 0%, ${opts.accentColor || '#2563eb'} 100%)`,
    description: opts.description || 'Collaborative space with channels, Notion workspaces, media galleries, and voice huddles.',
    ownerId: currentUserId,
    roles: [
      { id: adminRoleId, name: 'Admin', color: opts.accentColor || '#2563eb', permissions: ['ADMIN', 'MANAGE_CHANNELS', 'MANAGE_WORKSPACES', 'MANAGE_BOTS', 'SEND_MEDIA', 'EDIT_SERVER_WEBSITE'], position: 1 },
      { id: memberRoleId, name: 'Member', color: '#64748b', permissions: ['SEND_MEDIA'], position: 2 },
    ],
    memberRoles: {
      [currentUserId]: [adminRoleId],
      user_aria: [memberRoleId],
    },
    categories: [
      { id: catChatId, name: 'Channels', collapsed: false, order: 0 },
      { id: catWsId, name: 'Workspaces', collapsed: false, order: 1 },
      { id: catMediaId, name: 'Gallery', collapsed: false, order: 2 },
      { id: catVoiceId, name: 'Voice', collapsed: false, order: 3 },
    ],
    channels: [
      { id: chGeneralId, serverId, categoryId: catChatId, name: 'general', type: 'text', topic: `Welcome to ${opts.name}`, order: 0, unreadCount: 0 },
      { id: chWikiId, serverId, categoryId: catWsId, name: 'workspace', type: 'workspace', topic: 'Shared wiki & databases', order: 0, rootPageId: rootWikiPageId },
      { id: chMediaId, serverId, categoryId: catMediaId, name: 'gallery', type: 'media', topic: 'Visual inspirations & uploads', order: 0 },
      { id: chVoiceId, serverId, categoryId: catVoiceId, name: 'lounge', type: 'voice', topic: 'Live voice huddle', order: 0, scratchpadPageId },
    ],
    customEmojis: [{ id: uid('em'), name: 'spark', symbol: '✦' }],
    botIds: [],
  };

  next.social.serverOrder.push(serverId);
  next.social.messages[chGeneralId] = [
    {
      id: uid('msg'),
      conversationId: chGeneralId,
      authorId: currentUserId,
      content: `Created **${opts.name}**! Add bots in Server Settings, shape your **Website** front page, or start writing in \`📄 workspace\`.`,
      createdAt: now,
      reactions: [],
      attachments: [],
    },
  ];
  next.social.mediaItems[chMediaId] = [];
  next.social.voiceRooms[chVoiceId] = [];
  next.social.activeSpace = 'server';
  next.social.activeServerId = serverId;
  next.social.activeServerView = 'channel';
  next.social.activeChannelId = chGeneralId;
  next.social.socialModeActive = true;

  return { state: next, serverId };
}

export function createServerChannel(
  prevState: WorkspaceState,
  opts: {
    serverId: string;
    categoryId: string;
    name: string;
    type: ChannelType;
    topic?: string;
    isPublic?: boolean;
  }
): { state: WorkspaceState; channel: ServerChannel | null } {
  const next = cloneDeep(prevState);
  const srv = next.social?.servers[opts.serverId];
  if (!srv || !next.social) return { state: prevState, channel: null };

  const cleanName = opts.name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-_]/g, '') || 'new-channel';
  const chId = uid('ch');
  const now = new Date().toISOString();

  let rootPageId: string | undefined;
  let scratchpadPageId: string | undefined;

  if (opts.type === 'workspace') {
    rootPageId = uid('page');
    next.pages[rootPageId] = {
      id: rootPageId,
      title: opts.name.trim() || 'Workspace Channel',
      icon: '📄',
      cover: '',
      coverPosition: 50,
      parentId: null,
      spaceId: opts.serverId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
      propertyValues: {},
      createdAt: now,
      updatedAt: now,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          parentId: rootPageId,
          content: '',
          properties: {},
          children: [],
        },
      ],
    };
  } else if (opts.type === 'voice') {
    scratchpadPageId = uid('page');
    next.pages[scratchpadPageId] = {
      id: scratchpadPageId,
      title: `${opts.name.trim()} Scratchpad`,
      icon: '🗒️',
      cover: '',
      coverPosition: 50,
      parentId: null,
      spaceId: opts.serverId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'sans', smallText: true, fullWidth: true, locked: false },
      propertyValues: {},
      createdAt: now,
      updatedAt: now,
      blocks: [],
    };
    next.social.voiceRooms[chId] = [];
  } else if (opts.type === 'media') {
    next.social.mediaItems[chId] = [];
  } else if (opts.type === 'democratic') {
    if (!next.social.forumPosts) next.social.forumPosts = {};
    next.social.forumPosts[chId] = [];
  } else {
    next.social.messages[chId] = [];
  }

  const channel: ServerChannel = {
    id: chId,
    serverId: opts.serverId,
    categoryId: opts.categoryId,
    name: cleanName,
    type: opts.type,
    topic: opts.topic || '',
    icon: opts.type === 'democratic' ? '🗳️' : undefined,
    banner:
      opts.type === 'democratic'
        ? 'linear-gradient(135deg, #111113 0%, #1e3a8a 55%, #0f172a 100%)'
        : undefined,
    rules:
      opts.type === 'democratic'
        ? '1. Stay constructive and evidence-driven.\n2. Use flairs to organize proposals, debates, and questions.'
        : undefined,
    order: srv.channels.filter((c) => c.categoryId === opts.categoryId).length,
    rootPageId,
    scratchpadPageId,
    isPublic: opts.type === 'democratic' ? (opts.isPublic ?? true) : undefined,
    unreadCount: 0,
  };

  srv.channels.push(channel);
  next.social.activeChannelId = chId;
  next.social.activeServerView = 'channel';
  return { state: next, channel };
}
