import React, { useRef, useState } from 'react';
import {
  Bot,
  Plus,
  Settings,
  Shield,
  Smile,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  BotCommandActionType,
  BotDefinition,
  BotEventType,
  RolePermission,
  ServerRole,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { compressImageToBase64, uid } from '../../utils/id';
import { UserAvatar } from './UserAvatar';

const ALL_PERMISSIONS: { id: RolePermission; label: string }[] = [
  { id: 'ADMIN', label: 'Administrator' },
  { id: 'EDIT_SERVER_WEBSITE', label: 'Edit Server Website' },
  { id: 'MANAGE_CHANNELS', label: 'Manage Channels' },
  { id: 'MANAGE_WORKSPACES', label: 'Manage Workspaces' },
  { id: 'MANAGE_BOTS', label: 'Manage Bots' },
  { id: 'SEND_MEDIA', label: 'Send Media' },
];

const ROLE_COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#d97706', '#dc2626', '#6b7280'];

export const ServerSettingsModal: React.FC = () => {
  const { state, updateSocial, showToast } = useWorkspace();
  const social = state.social;
  const serverId = social?.serverSettingsServerId;
  const server = serverId && social ? social.servers[serverId] : null;

  const [tab, setTab] = useState<'overview' | 'roles' | 'bots'>('bots');
  // Overview & emoji state
  const [emojiName, setEmojiName] = useState('');
  const [emojiSymbol, setEmojiSymbol] = useState('✨');
  const emojiImgRef = useRef<HTMLInputElement>(null);

  // Role creator state
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState(ROLE_COLORS[0]);

  // Bot Studio state
  const [newBotName, setNewBotName] = useState('');
  const [newBotAvatar, setNewBotAvatar] = useState('🤖');
  const [newBotDesc, setNewBotDesc] = useState('');
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);

  // New slash command form
  const [cmdName, setCmdName] = useState('');
  const [cmdDesc, setCmdDesc] = useState('');
  const [cmdAction, setCmdAction] = useState<BotCommandActionType>('custom_embed');
  const [cmdTemplate, setCmdTemplate] = useState('Executed for {{user}}: {{args}}');
  const [cmdEmbedTitle, setCmdEmbedTitle] = useState('Bot Response');
  const [cmdDbId, setCmdDbId] = useState('');

  // New event listener form
  const [evtType, setEvtType] = useState<BotEventType>('MESSAGE_CREATE');
  const [evtKeyword, setEvtKeyword] = useState('');
  const [evtTemplate, setEvtTemplate] = useState('Noted {{user}}: "{{message}}"');
  const [evtChannelId, setEvtChannelId] = useState('');

  if (!social || !server) return null;

  const close = () =>
    updateSocial((s) => ({ ...s, serverSettingsServerId: null }), false);

  const serverBots = Object.values(social.bots).filter((b) => b.serverId === server.id);
  const activeBot =
    (selectedBotId && social.bots[selectedBotId]?.serverId === server.id
      ? social.bots[selectedBotId]
      : serverBots[0]) || null;

  const textChannels = server.channels.filter((c) => c.type === 'text');
  const serverDatabases = Object.values(state.databases).filter(
    (d) => !d.spaceId || d.spaceId === server.id
  );

  const handleUploadEmojiImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToBase64(file, 96, 0.9);
    const cleanName = (emojiName.trim() || file.name.replace(/\.[^.]+$/, ''))
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');
    updateSocial((s) => ({
      ...s,
      servers: {
        ...s.servers,
        [server.id]: {
          ...s.servers[server.id],
          customEmojis: [
            ...s.servers[server.id].customEmojis,
            { id: uid('em'), name: cleanName, symbol: emojiSymbol || '✨', imageUrl: dataUrl },
          ],
        },
      },
    }));
    setEmojiName('');
    showToast(`Added custom emoji :${cleanName}:`);
    e.target.value = '';
  };

  const handleAddTextEmoji = () => {
    const cleanName = emojiName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!cleanName || !emojiSymbol.trim()) return;
    updateSocial((s) => ({
      ...s,
      servers: {
        ...s.servers,
        [server.id]: {
          ...s.servers[server.id],
          customEmojis: [
            ...s.servers[server.id].customEmojis,
            { id: uid('em'), name: cleanName, symbol: emojiSymbol.trim() },
          ],
        },
      },
    }));
    setEmojiName('');
    showToast(`Added :${cleanName}:`);
  };

  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    const role: ServerRole = {
      id: uid('role'),
      name: newRoleName.trim(),
      color: newRoleColor,
      permissions: ['SEND_MEDIA'],
      position: server.roles.length + 1,
    };
    updateSocial((s) => ({
      ...s,
      servers: {
        ...s.servers,
        [server.id]: {
          ...s.servers[server.id],
          roles: [...s.servers[server.id].roles, role],
        },
      },
    }));
    setNewRoleName('');
    showToast(`Created role "${role.name}"`);
  };

  const toggleRolePermission = (roleId: string, perm: RolePermission) => {
    updateSocial((s) => ({
      ...s,
      servers: {
        ...s.servers,
        [server.id]: {
          ...s.servers[server.id],
          roles: s.servers[server.id].roles.map((r) => {
            if (r.id !== roleId) return r;
            const has = r.permissions.includes(perm);
            return {
              ...r,
              permissions: has
                ? r.permissions.filter((p) => p !== perm)
                : [...r.permissions, perm],
            };
          }),
        },
      },
    }));
  };

  const toggleMemberRole = (userId: string, roleId: string) => {
    updateSocial((s) => {
      const srv = s.servers[server.id];
      const existing = srv.memberRoles[userId] || [];
      const has = existing.includes(roleId);
      return {
        ...s,
        servers: {
          ...s.servers,
          [server.id]: {
            ...srv,
            memberRoles: {
              ...srv.memberRoles,
              [userId]: has ? existing.filter((id) => id !== roleId) : [...existing, roleId],
            },
          },
        },
      };
    });
  };

  const handleCreateBot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBotName.trim()) return;
    const botId = uid('bot');
    const handle = newBotName.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'custombot';
    const newBot: BotDefinition = {
      id: botId,
      serverId: server.id,
      name: newBotName.trim(),
      handle,
      avatar: newBotAvatar.trim() || '🤖',
      description: newBotDesc.trim() || 'Custom local server automation bot.',
      enabled: true,
      commands: [],
      listeners: [],
    };
    const botUserId = `user_${botId}`;
    updateSocial((s) => ({
      ...s,
      users: {
        ...s.users,
        [botUserId]: {
          id: botUserId,
          displayName: newBot.name,
          handle: newBot.handle,
          avatar: newBot.avatar,
          banner: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
          status: 'online',
          customStatus: 'Custom Bot',
          bio: newBot.description,
          isBot: true,
          botId,
          pinnedPageIds: [],
          posts: [],
          videos: [],
          friendIds: [],
        },
      },
      bots: { ...s.bots, [botId]: newBot },
      servers: {
        ...s.servers,
        [server.id]: {
          ...s.servers[server.id],
          botIds: [...s.servers[server.id].botIds, botId],
          memberRoles: {
            ...s.servers[server.id].memberRoles,
            [botUserId]: server.roles[server.roles.length - 1]
              ? [server.roles[server.roles.length - 1].id]
              : [],
          },
        },
      },
    }));
    setSelectedBotId(botId);
    setNewBotName('');
    setNewBotDesc('');
    showToast(`Created bot "${newBot.name}"`);
  };

  const handleAddCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBot || !cmdName.trim()) return;
    const clean = cmdName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!clean) return;
    updateSocial((s) => {
      const bot = s.bots[activeBot.id];
      if (!bot) return s;
      return {
        ...s,
        bots: {
          ...s.bots,
          [bot.id]: {
            ...bot,
            commands: [
              ...bot.commands,
              {
                name: clean,
                description: cmdDesc.trim() || `Run /${clean}`,
                args: [{ name: 'input', description: 'Optional argument', type: 'string' }],
                actionType: cmdAction,
                responseTemplate: cmdTemplate,
                embedTitle: cmdEmbedTitle,
                embedColor: server.accentColor,
                targetDatabaseId: cmdAction === 'custom_add_db_row' ? cmdDbId || serverDatabases[0]?.id : undefined,
              },
            ],
          },
        },
      };
    });
    setCmdName('');
    setCmdDesc('');
    showToast(`Registered /${clean} on ${activeBot.name}`);
  };

  const handleAddListener = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBot || !evtTemplate.trim()) return;
    updateSocial((s) => {
      const bot = s.bots[activeBot.id];
      if (!bot) return s;
      return {
        ...s,
        bots: {
          ...s.bots,
          [bot.id]: {
            ...bot,
            listeners: [
              ...bot.listeners,
              {
                id: uid('lst'),
                event: evtType,
                triggerKeyword: evtType === 'MESSAGE_CREATE' ? evtKeyword.trim() || undefined : undefined,
                targetChannelId: evtChannelId || textChannels[0]?.id,
                actionTemplate: evtTemplate.trim(),
                enabled: true,
              },
            ],
          },
        },
      };
    });
    setEvtKeyword('');
    showToast(`Added ${evtType} listener to ${activeBot.name}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={close}
    >
      <div
        role="dialog"
        aria-label={`${server.name} Settings`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[82vh] rounded-2xl bg-white dark:bg-[#151518] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col md:flex-row"
      >
        {/* Left Settings Nav */}
        <nav className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#141418] p-3 flex md:flex-col gap-1">
          <div className="hidden md:block px-2.5 py-2 mb-1">
            <div className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
              {server.icon} {server.name}
            </div>
            <div className="text-[11px] text-neutral-400">Server Settings</div>
          </div>

          {([
            { id: 'overview', label: 'Overview & Emojis', icon: Settings },
            { id: 'roles', label: 'Roles & Permissions', icon: Shield },
            { id: 'bots', label: 'Bots & Apps Studio', icon: Bot },
          ] as const).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-white'
                    : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-[#27272E] shrink-0">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              {tab === 'overview'
                ? 'Server Overview & Custom Emojis'
                : tab === 'roles'
                ? 'Roles & Permissions (RBAC)'
                : 'Bots & Apps — Local Bot Studio'}
            </h2>
            <button
              type="button"
              aria-label="Close server settings"
              onClick={close}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* TAB 1: Overview & Custom Emojis */}
            {tab === 'overview' && (
              <>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                      Server Name
                    </label>
                    <input
                      type="text"
                      value={server.name}
                      onChange={(e) =>
                        updateSocial((s) => ({
                          ...s,
                          servers: {
                            ...s.servers,
                            [server.id]: { ...s.servers[server.id], name: e.target.value },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={server.description}
                      onChange={(e) =>
                        updateSocial((s) => ({
                          ...s,
                          servers: {
                            ...s.servers,
                            [server.id]: { ...s.servers[server.id], description: e.target.value },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs"
                    />
                  </div>

                  {/* Public Server Account for Global Discovery Feed & Statuses */}
                  <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#111113] space-y-2.5">
                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                          Enable Public Server Account (Post in Global Feed)
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                          Allows admins to publish official announcements, research highlights, and live statuses under this server&apos;s public handle.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={server.isPublicAccount !== false}
                        onChange={(e) =>
                          updateSocial((s) => ({
                            ...s,
                            servers: {
                              ...s.servers,
                              [server.id]: {
                                ...s.servers[server.id],
                                isPublicAccount: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0"
                      />
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-neutral-400">@</span>
                      <input
                        type="text"
                        value={server.handle || ''}
                        onChange={(e) =>
                          updateSocial((s) => ({
                            ...s,
                            servers: {
                              ...s.servers,
                              [server.id]: {
                                ...s.servers[server.id],
                                handle: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''),
                              },
                            },
                          }))
                        }
                        placeholder="server_handle"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-xs font-mono text-neutral-900 dark:text-[#ECECEF]"
                      />
                    </div>
                  </div>
                </div>

                {/* Custom Server Emojis */}
                <div className="pt-4 border-t border-neutral-200 dark:border-[#27272E] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800 dark:text-[#ECECEF]">
                    <Smile className="w-4 h-4 text-neutral-500" />
                    <span>Custom Server Emojis</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={emojiName}
                      onChange={(e) => setEmojiName(e.target.value)}
                      placeholder="shortcode (e.g. shipit)"
                      className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs w-44"
                    />
                    <input
                      type="text"
                      value={emojiSymbol}
                      onChange={(e) => setEmojiSymbol(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-sm w-14 text-center"
                    />
                    <button
                      type="button"
                      onClick={handleAddTextEmoji}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Add Emoji
                    </button>
                    <button
                      type="button"
                      onClick={() => emojiImgRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] text-xs font-medium hover:bg-neutral-50 dark:hover:bg-[#232329]"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Image Emoji</span>
                    </button>
                    <input
                      ref={emojiImgRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadEmojiImage}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {server.customEmojis.map((em) => (
                      <div
                        key={em.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1c1c21]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {em.imageUrl ? (
                            <img src={em.imageUrl} alt={em.name} className="w-5 h-5 object-contain" />
                          ) : (
                            <span className="text-base">{em.symbol}</span>
                          )}
                          <span className="text-xs font-mono truncate">:{em.name}:</span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove :${em.name}:`}
                          onClick={() =>
                            updateSocial((s) => ({
                              ...s,
                              servers: {
                                ...s.servers,
                                [server.id]: {
                                  ...s.servers[server.id],
                                  customEmojis: s.servers[server.id].customEmojis.filter(
                                    (x) => x.id !== em.id
                                  ),
                                },
                              },
                            }))
                          }
                          className="text-neutral-400 hover:text-red-500 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: Roles & Permissions */}
            {tab === 'roles' && (
              <div className="space-y-5">
                <form onSubmit={handleCreateRole} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    placeholder="New role name (e.g. Reviewer)"
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs"
                  />
                  <div className="flex items-center gap-1">
                    {ROLE_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Role color ${c}`}
                        onClick={() => setNewRoleColor(c)}
                        className={`w-5 h-5 rounded-full ${
                          newRoleColor === c ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-white' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Role</span>
                  </button>
                </form>

                <div className="space-y-3">
                  {server.roles.map((role) => (
                    <div
                      key={role.id}
                      className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1c1c21] space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: role.color }}
                          />
                          <span className="text-sm font-semibold text-neutral-900 dark:text-white">
                            {role.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-neutral-400 tabular-nums">
                          {role.permissions.length} permissions
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {ALL_PERMISSIONS.map((perm) => {
                          const enabled = role.permissions.includes(perm.id);
                          return (
                            <label
                              key={perm.id}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-[11px] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={() => toggleRolePermission(role.id, perm.id)}
                                className="accent-[var(--accent)]"
                              />
                              <span>{perm.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Member Role Assignments */}
                <div className="pt-3 border-t border-neutral-200 dark:border-[#27272E] space-y-2">
                  <h3 className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                    Member Role Assignments
                  </h3>
                  <div className="space-y-1.5">
                    {Object.values(social.users)
                      .filter((u) => !u.isBot)
                      .map((u) => {
                        const assigned = server.memberRoles[u.id] || [];
                        return (
                          <div
                            key={u.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E]"
                          >
                            <div className="flex items-center gap-2">
                              <UserAvatar user={u} size="xs" showStatus={false} />
                              <span className="text-xs font-medium">{u.displayName}</span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {server.roles.map((r) => {
                                const active = assigned.includes(r.id);
                                return (
                                  <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => toggleMemberRole(u.id, r.id)}
                                    className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${
                                      active
                                        ? 'text-white border-transparent'
                                        : 'border-neutral-200 dark:border-[#27272E] text-neutral-500'
                                    }`}
                                    style={active ? { backgroundColor: r.color } : undefined}
                                  >
                                    {r.name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Bots & Apps Studio */}
            {tab === 'bots' && (
              <div className="space-y-5">
                {/* Installed Bots Selector + Create New Bot */}
                <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4">
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                      Installed Bots ({serverBots.length})
                    </div>
                    {serverBots.map((bot) => (
                      <button
                        key={bot.id}
                        type="button"
                        onClick={() => setSelectedBotId(bot.id)}
                        className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          activeBot?.id === bot.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-neutral-200 dark:border-[#27272E] hover:bg-neutral-50 dark:hover:bg-[#232329]/50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-lg shrink-0">{bot.avatar}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{bot.name}</div>
                            <div className="text-[10px] text-neutral-500 tabular-nums">
                              {bot.commands.length} cmds · {bot.listeners.length} hooks
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-semibold ${
                            bot.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-400'
                          }`}
                        >
                          {bot.enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    ))}

                    {/* Create Custom Bot Form */}
                    <form
                      onSubmit={handleCreateBot}
                      className="p-3 rounded-xl border border-dashed border-neutral-300 dark:border-[#27272E] space-y-2 mt-3"
                    >
                      <div className="text-xs font-semibold text-neutral-800 dark:text-[#ECECEF]">
                        + New Custom Bot
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newBotAvatar}
                          onChange={(e) => setNewBotAvatar(e.target.value)}
                          className="w-10 px-1.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-center text-sm"
                        />
                        <input
                          type="text"
                          value={newBotName}
                          onChange={(e) => setNewBotName(e.target.value)}
                          placeholder="Bot name..."
                          className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={newBotDesc}
                        onChange={(e) => setNewBotDesc(e.target.value)}
                        placeholder="Short description..."
                        className="w-full px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs"
                      />
                      <button
                        type="submit"
                        disabled={!newBotName.trim()}
                        className="w-full py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        Create Bot
                      </button>
                    </form>
                  </div>

                  {/* Selected Bot Editor */}
                  {activeBot ? (
                    <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] p-4 space-y-5 bg-neutral-50/40 dark:bg-[#1b1b20]">
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-[#27272E]">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{activeBot.avatar}</span>
                          <div>
                            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                              {activeBot.name}
                            </h3>
                            <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                              {activeBot.description}
                            </p>
                          </div>
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={activeBot.enabled}
                            onChange={(e) =>
                              updateSocial((s) => ({
                                ...s,
                                bots: {
                                  ...s.bots,
                                  [activeBot.id]: {
                                    ...s.bots[activeBot.id],
                                    enabled: e.target.checked,
                                  },
                                },
                              }))
                            }
                            className="accent-[var(--accent)] w-4 h-4"
                          />
                          <span>Enabled</span>
                        </label>
                      </div>

                      {/* Slash Commands List + Builder */}
                      <div className="space-y-2.5">
                        <div className="text-xs font-semibold text-neutral-700 dark:text-[#ECECEF]">
                          Slash Commands ({activeBot.commands.length})
                        </div>
                        <div className="space-y-1.5">
                          {activeBot.commands.map((c) => (
                            <div
                              key={c.name}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#151519] border border-neutral-200 dark:border-[#27272E] text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                                  /{c.name}
                                </span>
                                <span className="text-neutral-400 ml-2">{c.description}</span>
                              </div>
                              <button
                                type="button"
                                aria-label={`Delete /${c.name}`}
                                onClick={() =>
                                  updateSocial((s) => ({
                                    ...s,
                                    bots: {
                                      ...s.bots,
                                      [activeBot.id]: {
                                        ...s.bots[activeBot.id],
                                        commands: s.bots[activeBot.id].commands.filter(
                                          (x) => x.name !== c.name
                                        ),
                                      },
                                    },
                                  }))
                                }
                                className="text-neutral-400 hover:text-red-500 p-1 shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <form
                          onSubmit={handleAddCommand}
                          className="p-3 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151519] space-y-2"
                        >
                          <div className="text-[11px] font-semibold text-neutral-500">
                            Register Custom Slash Command
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={cmdName}
                              onChange={(e) => setCmdName(e.target.value)}
                              placeholder="command name (e.g. standup)"
                              className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs font-mono"
                            />
                            <select
                              value={cmdAction}
                              onChange={(e) => setCmdAction(e.target.value as BotCommandActionType)}
                              className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                            >
                              <option value="custom_reply">Send Reply Message</option>
                              <option value="custom_embed">Send Rich Embed Card</option>
                              <option value="custom_add_db_row">Add Row to Workspace Database</option>
                            </select>
                          </div>
                          <input
                            type="text"
                            value={cmdDesc}
                            onChange={(e) => setCmdDesc(e.target.value)}
                            placeholder="Command description..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                          />
                          {cmdAction === 'custom_embed' && (
                            <input
                              type="text"
                              value={cmdEmbedTitle}
                              onChange={(e) => setCmdEmbedTitle(e.target.value)}
                              placeholder="Embed card title..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                            />
                          )}
                          {cmdAction === 'custom_add_db_row' && (
                            <select
                              value={cmdDbId || serverDatabases[0]?.id || ''}
                              onChange={(e) => setCmdDbId(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                            >
                              {serverDatabases.map((db) => (
                                <option key={db.id} value={db.id}>
                                  Target DB: {db.icon} {db.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            value={cmdTemplate}
                            onChange={(e) => setCmdTemplate(e.target.value)}
                            placeholder="Response template (supports {{user}}, {{args}})"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                          />
                          <button
                            type="submit"
                            disabled={!cmdName.trim()}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            Add Slash Command
                          </button>
                        </form>
                      </div>

                      {/* Event Listeners */}
                      <div className="space-y-2.5 pt-3 border-t border-neutral-200 dark:border-[#27272E]">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-[#ECECEF]">
                          <Zap className="w-3.5 h-3.5 text-amber-500" />
                          <span>Event Listeners ({activeBot.listeners.length})</span>
                        </div>
                        {activeBot.listeners.map((l) => (
                          <div
                            key={l.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#151519] border border-neutral-200 dark:border-[#27272E] text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                {l.event}
                              </span>
                              {l.triggerKeyword && (
                                <span className="ml-1.5 text-neutral-400">
                                  if contains &ldquo;{l.triggerKeyword}&rdquo;
                                </span>
                              )}
                              <div className="text-[11px] text-neutral-500 truncate mt-0.5">
                                → {l.actionTemplate}
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label="Delete event listener"
                              onClick={() =>
                                updateSocial((s) => ({
                                  ...s,
                                  bots: {
                                    ...s.bots,
                                    [activeBot.id]: {
                                      ...s.bots[activeBot.id],
                                      listeners: s.bots[activeBot.id].listeners.filter(
                                        (x) => x.id !== l.id
                                      ),
                                    },
                                  },
                                }))
                              }
                              className="text-neutral-400 hover:text-red-500 p-1 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}

                        <form
                          onSubmit={handleAddListener}
                          className="p-3 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151519] space-y-2"
                        >
                          <div className="text-[11px] font-semibold text-neutral-500">
                            Add Event Automation Hook
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={evtType}
                              onChange={(e) => setEvtType(e.target.value as BotEventType)}
                              className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                            >
                              <option value="MESSAGE_CREATE">On Message Create</option>
                              <option value="DATABASE_ITEM_UPDATED">On Database Item Updated</option>
                            </select>
                            {evtType === 'MESSAGE_CREATE' ? (
                              <input
                                type="text"
                                value={evtKeyword}
                                onChange={(e) => setEvtKeyword(e.target.value)}
                                placeholder="Trigger keyword (e.g. benchmark)"
                                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                              />
                            ) : (
                              <select
                                value={evtChannelId || textChannels[0]?.id || ''}
                                onChange={(e) => setEvtChannelId(e.target.value)}
                                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                              >
                                {textChannels.map((ch) => (
                                  <option key={ch.id} value={ch.id}>
                                    Post to #{ch.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                          <input
                            type="text"
                            value={evtTemplate}
                            onChange={(e) => setEvtTemplate(e.target.value)}
                            placeholder="Template ({{user}}, {{message}}, {{page}}, {{property}}, {{value}})"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b20] text-xs"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            Add Listener
                          </button>
                        </form>
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-xs text-neutral-400">
                      Select or create a bot to configure slash commands and event listeners.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
