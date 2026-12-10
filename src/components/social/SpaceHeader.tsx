import React, { useMemo } from 'react';
import {
  FileText,
  Globe,
  Headphones,
  Image as ImageIcon,
  MessageSquare,
  Settings,
} from 'lucide-react';
import { Server, SpaceSection } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  filterChannelsBySection,
  resolveActiveSpaceSection,
  summarizeSpaceMembers,
} from '../../engine/spaceStudio';
import { FluentEmoji } from '../FluentEmoji';
import { UserAvatar } from './UserAvatar';
import { MemberListDrawer } from './MemberListDrawer';

interface SpaceHeaderProps {
  server: Server;
}

const PILLARS: {
  id: SpaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Globe },
  { id: 'discuss', label: 'Discuss', icon: MessageSquare },
  { id: 'workspaces', label: 'Workspaces', icon: FileText },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'rooms', label: 'Rooms', icon: Headphones },
];

export const SpaceHeader: React.FC<SpaceHeaderProps> = ({ server }) => {
  const { state, enterServerWebsite, enterServerChannel, updateSocial } = useWorkspace();
  const social = state.social;

  const activeChannel = useMemo(
    () =>
      social?.activeChannelId
        ? server.channels.find((c) => c.id === social.activeChannelId) || null
        : null,
    [server.channels, social?.activeChannelId]
  );

  const activeSection: SpaceSection = resolveActiveSpaceSection(
    social?.activeServerView,
    social?.activeSpaceSection,
    activeChannel
  );

  const memberSummary = useMemo(() => {
    if (!social) return { all: [], online: [], groupedByRole: [] };
    return summarizeSpaceMembers(server, social.users);
  }, [server, social]);

  const discussUnread = useMemo(
    () =>
      filterChannelsBySection(server.channels, 'discuss').reduce(
        (sum, c) => sum + (c.unreadCount || 0),
        0
      ),
    [server.channels]
  );

  const activeVoiceCount = useMemo(() => {
    if (!social) return 0;
    return filterChannelsBySection(server.channels, 'rooms').reduce(
      (sum, ch) => sum + (social.voiceRooms[ch.id]?.length || 0),
      0
    );
  }, [server.channels, social]);

  if (!social) return null;

  const handleSelectPillar = (pillar: SpaceSection) => {
    if (pillar === 'home') {
      enterServerWebsite(server.id);
      return;
    }

    if (pillar === 'rooms') {
      updateSocial(
        (s) => ({
          ...s,
          activeSpace: 'server',
          activeServerId: server.id,
          activeServerView: 'channel',
          activeSpaceSection: 'rooms',
          activeChannelId: null,
          activeThreadMessageId: null,
          profileFullPage: false,
        }),
        false
      );
      return;
    }

    const sectionChannels = filterChannelsBySection(server.channels, pillar);
    const keepCurrent =
      activeChannel && sectionChannels.some((ch) => ch.id === activeChannel.id)
        ? activeChannel
        : sectionChannels[0];

    if (keepCurrent) {
      enterServerChannel(server.id, keepCurrent.id);
    } else {
      updateSocial(
        (s) => ({
          ...s,
          activeSpace: 'server',
          activeServerId: server.id,
          activeServerView: 'channel',
          activeSpaceSection: pillar,
          activeChannelId: null,
          activeThreadMessageId: null,
          profileFullPage: false,
        }),
        false
      );
    }
  };

  const previewUsers =
    memberSummary.online.length > 0
      ? memberSummary.online.slice(0, 4)
      : memberSummary.all.slice(0, 4);
  const extraCount = Math.max(0, memberSummary.all.length - previewUsers.length);

  return (
    <div
      data-testid="space-header"
      className="relative z-30 shrink-0 bg-white dark:bg-[#111113] border-b border-neutral-200/80 dark:border-[#27272E]/80 px-4 sm:px-6 py-2.5 select-none"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap xl:flex-nowrap">
        {/* Left: Space Identity */}
        <div className="flex items-center gap-2.5 min-w-0 shrink">
          <button
            type="button"
            onClick={() => enterServerWebsite(server.id)}
            className="w-9 h-9 rounded-xl border border-neutral-200/90 dark:border-[#27272E] flex items-center justify-center shrink-0 transition-transform hover:scale-[1.03]"
            style={{
              backgroundColor: server.accentColor ? `${server.accentColor}1f` : undefined,
            }}
            title={`${server.name} Home`}
          >
            <FluentEmoji emoji={server.icon || server.shortCode || '🏛️'} size={22} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-[#ECECEF] truncate">
                {server.name}
              </h1>
              <span className="hidden 2xl:inline text-xs text-neutral-400 dark:text-[#666672] font-mono tabular-nums shrink-0">
                · {memberSummary.online.length} online
              </span>
            </div>
            {server.description && (
              <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate max-w-[260px] hidden sm:block">
                {server.description}
              </p>
            )}
          </div>
        </div>

        {/* Center: 5-Pillar Segmented Navigation */}
        <nav
          aria-label={`${server.name} sections`}
          role="tablist"
          className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-neutral-100/90 dark:bg-[#151518] border border-neutral-200/80 dark:border-[#27272E] overflow-x-auto no-scrollbar max-w-full"
        >
          {PILLARS.map((p) => {
            const Icon = p.icon;
            const isActive = activeSection === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`space-pillar-${p.id}`}
                onClick={() => handleSelectPillar(p.id)}
                className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                  isActive
                    ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] shadow-xs border border-neutral-200/80 dark:border-[#32323D]'
                    : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-[var(--accent)]' : 'opacity-80'
                  }`}
                />
                <span>{p.label}</span>
                {p.id === 'discuss' && discussUnread > 0 && !isActive && (
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                    aria-label={`${discussUnread} unread`}
                  />
                )}
                {p.id === 'rooms' && activeVoiceCount > 0 && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400 ml-0.5"
                    title={`${activeVoiceCount} live in voice rooms`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {activeVoiceCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Figma-Style Overlapping Member Avatar Stack + Space Settings */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="space-members-trigger"
            aria-haspopup="dialog"
            aria-expanded={Boolean(social.memberListOpen)}
            aria-label={`View ${memberSummary.all.length} Space members (${memberSummary.online.length} online)`}
            title="Members & Roles"
            onClick={() =>
              updateSocial((s) => ({ ...s, memberListOpen: !s.memberListOpen }), false)
            }
            className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full border transition-all whitespace-nowrap shrink-0 ${
              social.memberListOpen
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                : 'border-neutral-200/90 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] hover:border-neutral-300 dark:hover:border-[#363642] text-neutral-700 dark:text-[#ECECEF]'
            }`}
          >
            <div className="flex items-center -space-x-2">
              {previewUsers.map((u) => (
                <div
                  key={u.id}
                  className="rounded-full ring-2 ring-white dark:ring-[#111113]"
                >
                  <UserAvatar user={u} size="xs" showStatus={false} />
                </div>
              ))}
            </div>
            <span className="text-[11px] font-mono tabular-nums font-medium text-neutral-600 dark:text-[#9A9AA6] pl-0.5">
              {extraCount > 0 ? `+${extraCount}` : `${memberSummary.all.length}`}
            </span>
          </button>

          <button
            type="button"
            data-testid="space-settings-btn"
            aria-label="Space Settings, Roles and Bot Studio"
            title="Space Settings, Roles & Bot Studio"
            onClick={() =>
              updateSocial((s) => ({ ...s, serverSettingsServerId: server.id }), false)
            }
            className="p-2 rounded-xl border border-neutral-200/80 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Anchored Floating Members & Roles Popover */}
      <MemberListDrawer server={server} />
    </div>
  );
};
