import {
  ChannelType,
  Server,
  ServerChannel,
  SpaceSection,
  StatusUpdate,
  UserProfile,
} from '../types/social';

export const SPACE_SECTION_CHANNEL_TYPES: Record<SpaceSection, ChannelType[]> = {
  home: [],
  discuss: ['text', 'democratic'],
  workspaces: ['workspace'],
  media: ['media'],
  rooms: ['voice'],
};

export function getSpaceSectionForChannelType(type: ChannelType): SpaceSection {
  if (type === 'text' || type === 'democratic') return 'discuss';
  if (type === 'workspace') return 'workspaces';
  if (type === 'media') return 'media';
  return 'rooms';
}

export function resolveActiveSpaceSection(
  activeServerView: 'channel' | 'website' | undefined,
  activeSpaceSection: SpaceSection | undefined,
  activeChannel: ServerChannel | null
): SpaceSection {
  if (activeServerView === 'website') return 'home';
  if (activeSpaceSection) return activeSpaceSection;
  if (activeChannel) return getSpaceSectionForChannelType(activeChannel.type);
  return 'home';
}

export function filterChannelsBySection(
  channels: ServerChannel[],
  section: SpaceSection
): ServerChannel[] {
  const allowed = SPACE_SECTION_CHANNEL_TYPES[section];
  if (!allowed.length) return [];
  return channels
    .filter((ch) => allowed.includes(ch.type))
    .sort((a, b) => a.order - b.order);
}

export function reorderChannelsInSection(
  channels: ServerChannel[],
  section: SpaceSection,
  draggedId: string,
  targetId: string
): ServerChannel[] {
  if (draggedId === targetId) return channels;
  const sectionChannels = filterChannelsBySection(channels, section);
  const fromIdx = sectionChannels.findIndex((c) => c.id === draggedId);
  const toIdx = sectionChannels.findIndex((c) => c.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return channels;

  const reordered = [...sectionChannels];
  const [moved] = reordered.splice(fromIdx, 1);
  reordered.splice(toIdx, 0, moved);

  const orderById = new Map<string, number>();
  reordered.forEach((ch, idx) => orderById.set(ch.id, idx));

  return channels.map((ch) =>
    orderById.has(ch.id) ? { ...ch, order: orderById.get(ch.id)! } : ch
  );
}

export function updateChannelInList(
  channels: ServerChannel[],
  channelId: string,
  patch: Partial<Pick<ServerChannel, 'name' | 'topic' | 'isPublic'>>
): ServerChannel[] {
  return channels.map((ch) => {
    if (ch.id !== channelId) return ch;
    const cleanName =
      patch.name !== undefined
        ? patch.name.trim().toLowerCase().replace(/\s+/g, '-') || ch.name
        : ch.name;
    return {
      ...ch,
      ...patch,
      name: cleanName,
    };
  });
}

export function deleteChannelFromList(
  channels: ServerChannel[],
  channelId: string
): ServerChannel[] {
  return channels.filter((ch) => ch.id !== channelId);
}

export function reorderSpaceOrder(
  order: string[],
  draggedId: string,
  targetId: string
): string[] {
  if (draggedId === targetId) return order;
  const fromIdx = order.indexOf(draggedId);
  const toIdx = order.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return order;

  const next = [...order];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function togglePinnedServer(
  unpinnedIds: string[] | undefined,
  serverId: string
): string[] {
  const list = unpinnedIds || [];
  if (list.includes(serverId)) {
    return list.filter((id) => id !== serverId);
  }
  return [...list, serverId];
}

export function getPinnedServerIds(
  serverOrder: string[],
  unpinnedIds: string[] | undefined
): string[] {
  const unpinned = new Set(unpinnedIds || []);
  return serverOrder.filter((id) => !unpinned.has(id));
}

export function getUnpinnedServerIds(
  serverOrder: string[],
  unpinnedIds: string[] | undefined
): string[] {
  const unpinned = new Set(unpinnedIds || []);
  return serverOrder.filter((id) => unpinned.has(id));
}

export type PollsTypeFilter = 'all' | 'polls' | 'proposals' | 'debates';

export function matchesPollsTypeFilter(
  post: { flair: string; poll?: unknown },
  typeFilter: PollsTypeFilter
): boolean {
  if (typeFilter === 'all') return true;
  if (typeFilter === 'polls') return Boolean(post.poll);
  const flair = (post.flair || '').toLowerCase();
  if (typeFilter === 'proposals') return flair.includes('rfc') || flair.includes('proposal');
  if (typeFilter === 'debates') return flair.includes('debate') || flair.includes('question');
  return true;
}

export interface RoleMemberGroup {
  id: string;
  title: string;
  color?: string;
  members: UserProfile[];
}

export interface SpaceMemberSummary {
  all: UserProfile[];
  online: UserProfile[];
  groupedByRole: RoleMemberGroup[];
}

export function summarizeSpaceMembers(
  server: Server,
  users: Record<string, UserProfile>
): SpaceMemberSummary {
  const memberIds = Object.keys(server.memberRoles).filter((uid) => Boolean(users[uid]));
  const all = memberIds.map((uid) => users[uid]);
  const online = all.filter((u) => u.status === 'online' || u.status === 'idle' || u.status === 'dnd');

  const sortedRoles = [...server.roles].sort((a, b) => a.position - b.position);
  const assigned = new Set<string>();
  const groupedByRole: RoleMemberGroup[] = [];

  for (const role of sortedRoles) {
    const members = memberIds
      .filter((uid) => !assigned.has(uid) && (server.memberRoles[uid] || []).includes(role.id))
      .map((uid) => users[uid]);
    if (members.length > 0) {
      members.forEach((m) => assigned.add(m.id));
      groupedByRole.push({
        id: role.id,
        title: role.name,
        color: role.color,
        members,
      });
    }
  }

  const others = memberIds.filter((uid) => !assigned.has(uid)).map((uid) => users[uid]);
  if (others.length > 0) {
    groupedByRole.push({
      id: 'members_other',
      title: 'Members',
      members: others,
    });
  }

  return { all, online, groupedByRole };
}

export interface LatestStatusEntry {
  user: UserProfile;
  statusId?: string;
  emoji?: string;
  text: string;
  activityTag?: string;
  createdAt?: string;
  likesCount: number;
}

export interface LatestStoryEntry {
  user: UserProfile;
  latestStory: StatusUpdate;
  storyCount: number;
  isCurrentUser: boolean;
}

export function buildLatestStatusesList(
  users: Record<string, UserProfile>,
  statuses: StatusUpdate[] | undefined,
  currentUserId: string,
  query = ''
): LatestStatusEntry[] {
  const q = query.trim().toLowerCase();
  const latestByUser = new Map<string, StatusUpdate>();

  const sortedStatuses = [...(statuses || [])]
    .filter((st) => st.authorType === 'user' && Boolean(users[st.authorId]))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  for (const st of sortedStatuses) {
    if (!latestByUser.has(st.authorId)) {
      latestByUser.set(st.authorId, st);
    }
  }

  const entries: LatestStatusEntry[] = [];
  for (const user of Object.values(users)) {
    if (user.isBot) continue;
    const latest = latestByUser.get(user.id);
    const text = (latest?.text || user.customStatus || '').trim();
    if (!text) continue;
    entries.push({
      user,
      statusId: latest?.id,
      emoji: latest?.emoji,
      text,
      activityTag: latest?.activityTag,
      createdAt: latest?.createdAt || user.statusHistory?.[0]?.createdAt,
      likesCount: latest?.likedBy.length || 0,
    });
  }

  entries.sort((a, b) => {
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (bTime !== aTime) return bTime - aTime;
    if (a.user.id === currentUserId) return -1;
    if (b.user.id === currentUserId) return 1;
    return a.user.displayName.localeCompare(b.user.displayName);
  });

  if (!q) return entries;
  return entries.filter(
    (entry) =>
      entry.user.displayName.toLowerCase().includes(q) ||
      entry.text.toLowerCase().includes(q) ||
      (entry.activityTag || '').toLowerCase().includes(q)
  );
}

export function buildLatestStoriesList(
  users: Record<string, UserProfile>,
  statuses: StatusUpdate[] | undefined,
  currentUserId: string,
  query = ''
): LatestStoryEntry[] {
  const q = query.trim().toLowerCase();
  const byUser = new Map<string, StatusUpdate[]>();

  for (const st of statuses || []) {
    if (st.authorType !== 'user' || !users[st.authorId]) continue;
    const list = byUser.get(st.authorId) || [];
    list.push(st);
    byUser.set(st.authorId, list);
  }

  const entries: LatestStoryEntry[] = [];
  for (const [authorId, list] of byUser.entries()) {
    const user = users[authorId];
    if (!user) continue;
    const sorted = [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    entries.push({
      user,
      latestStory: sorted[0],
      storyCount: sorted.length,
      isCurrentUser: authorId === currentUserId,
    });
  }

  entries.sort((a, b) => {
    if (a.isCurrentUser && !b.isCurrentUser) return -1;
    if (!a.isCurrentUser && b.isCurrentUser) return 1;
    return (
      new Date(b.latestStory.createdAt).getTime() -
      new Date(a.latestStory.createdAt).getTime()
    );
  });

  if (!q) return entries;
  return entries.filter(
    (entry) =>
      entry.user.displayName.toLowerCase().includes(q) ||
      entry.latestStory.text.toLowerCase().includes(q) ||
      (entry.latestStory.activityTag || '').toLowerCase().includes(q)
  );
}

