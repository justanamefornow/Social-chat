import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Bot,
  CornerUpLeft,
  Database,
  Edit3,
  Film,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  PenTool,
  Pin,
  Plus,
  Send,
  Slash,
  Smile,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  MessageAttachment,
  MessageEmbed,
  ViewType,
  WhiteboardData,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { getAvailableSlashCommands } from '../../engine/bots';
import { compressImageToBase64, readFileAsDataUrl, uid } from '../../utils/id';
import { UserAvatar } from './UserAvatar';
import { FluentEmoji } from '../FluentEmoji';
import { FluentEmojiPicker } from '../FluentEmojiPicker';
import { DatabaseView } from '../database/DatabaseView';
import { WhiteboardBlock } from '../editor/WhiteboardBlock';

const QUICK_REACTIONS = ['👍', '🔥', '✨', '💡', '🎉', '❤️', '👀', '🚀'];

function formatMessageTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

interface ChatStageProps {
  conversationId: string;
  serverId?: string | null;
  title?: string;
  topic?: string;
  compact?: boolean;
}

export const ChatStage: React.FC<ChatStageProps> = ({
  conversationId,
  serverId = null,
  title,
  topic,
  compact = false,
}) => {
  const {
    state,
    createDatabase,
    sendChatMessage,
    toggleMessageReaction,
    editChatMessage,
    deleteChatMessage,
    togglePinMessage,
    triggerBotInteraction,
    saveMessageToWorkspace,
    openUserProfile,
    updateSocial,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<MessageAttachment[]>([]);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [pickerTab, setPickerTab] = useState<'none' | 'gif' | 'emoji'>('none');
  const [spawnMenuOpen, setSpawnMenuOpen] = useState(false);
  const [spawnDbTitle, setSpawnDbTitle] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [reactPickerForId, setReactPickerForId] = useState<string | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [threadDraft, setThreadDraft] = useState('');

  const listEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customGifInputRef = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const server = serverId && social ? social.servers[serverId] : null;
  const allMessages = useMemo(
    () => (social?.messages[conversationId] || []),
    [social?.messages, conversationId]
  );

  // Separate main stream vs thread replies
  const mainMessages = useMemo(() => {
    const stream = allMessages.filter((m) => !m.threadParentId);
    return showPinnedOnly ? stream.filter((m) => m.pinned) : stream;
  }, [allMessages, showPinnedOnly]);

  const threadCountByParent = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of allMessages) {
      if (m.threadParentId) {
        map[m.threadParentId] = (map[m.threadParentId] || 0) + 1;
      }
    }
    return map;
  }, [allMessages]);

  const pinnedCount = useMemo(
    () => allMessages.filter((m) => !m.threadParentId && m.pinned).length,
    [allMessages]
  );

  const activeThreadParent = useMemo(() => {
    if (!social?.activeThreadMessageId) return null;
    return allMessages.find((m) => m.id === social.activeThreadMessageId) || null;
  }, [allMessages, social?.activeThreadMessageId]);

  const threadMessages = useMemo(() => {
    if (!activeThreadParent) return [];
    return allMessages.filter((m) => m.threadParentId === activeThreadParent.id);
  }, [allMessages, activeThreadParent]);

  // Slash command suggestions when draft starts with /
  const slashCommands = useMemo(() => {
    if (!draft.startsWith('/')) return [];
    const available = getAvailableSlashCommands(state, serverId);
    const token = draft.slice(1).split(/\s+/)[0].toLowerCase();
    return available.filter(
      (item) =>
        !token ||
        item.command.name.toLowerCase().includes(token) ||
        item.command.description.toLowerCase().includes(token)
    );
  }, [draft, state, serverId]);

  useEffect(() => {
    setSlashIndex(0);
  }, [draft]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mainMessages.length, conversationId]);

  if (!social) return null;

  const getAuthorRoleColor = (userId: string): string | undefined => {
    if (!server) return undefined;
    const roleIds = server.memberRoles[userId] || [];
    const roles = server.roles
      .filter((r) => roleIds.includes(r.id))
      .sort((a, b) => a.position - b.position);
    return roles[0]?.color;
  };

  const getAuthorRoleName = (userId: string): string | undefined => {
    if (!server) return undefined;
    const roleIds = server.memberRoles[userId] || [];
    const roles = server.roles
      .filter((r) => roleIds.includes(r.id))
      .sort((a, b) => a.position - b.position);
    return roles[0]?.name;
  };

  const handleSend = () => {
    const trimmed = draft.trim();
    if (!trimmed && pendingAttachments.length === 0) return;
    sendChatMessage(conversationId, {
      content: trimmed,
      attachments: pendingAttachments,
      replyToId: replyToId || undefined,
      serverId,
    });
    setDraft('');
    setPendingAttachments([]);
    setReplyToId(null);
    setPickerTab('none');
    setSpawnMenuOpen(false);
  };

  const handleSpawnChatDatabase = (initialViewType: ViewType) => {
    const label =
      spawnDbTitle.trim() ||
      (initialViewType === 'map'
        ? 'Shared Map & Dashboard'
        : `Shared ${initialViewType.charAt(0).toUpperCase() + initialViewType.slice(1)}`);
    const { dbId } = createDatabase({
      name: label,
      asFullPage: false,
      initialViewType,
    });
    sendChatMessage(conversationId, {
      content: `Shared an interactive **${label}** database in chat:`,
      embeddedDatabaseId: dbId,
      serverId,
    });
    setSpawnDbTitle('');
    setSpawnMenuOpen(false);
    showToast(`Spawned "${label}" database in chat`);
  };

  const handleSpawnChatWhiteboard = () => {
    const titleText = spawnDbTitle.trim() || 'Shared Whiteboard';
    sendChatMessage(conversationId, {
      content: `Opened **${titleText}** — draw together directly in chat:`,
      embeddedWhiteboard: { strokes: [], background: 'dots' },
      serverId,
    });
    setSpawnDbTitle('');
    setSpawnMenuOpen(false);
    showToast('Spawned interactive whiteboard in chat');
  };

  const updateEmbeddedWhiteboard = (msgId: string, nextData: WhiteboardData) => {
    updateSocial(
      (s) => ({
        ...s,
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).map((m) =>
            m.id === msgId ? { ...m, embeddedWhiteboard: nextData } : m
          ),
        },
      }),
      false
    );
  };

  const handleSendThread = () => {
    if (!activeThreadParent) return;
    const trimmed = threadDraft.trim();
    if (!trimmed) return;
    sendChatMessage(conversationId, {
      content: trimmed,
      threadParentId: activeThreadParent.id,
      serverId,
    });
    setThreadDraft('');
  };

  const handleAttachFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const added: MessageAttachment[] = [];
    for (const file of Array.from(files)) {
      if (file.type.startsWith('video/')) {
        const url = await readFileAsDataUrl(file);
        added.push({
          id: uid('att'),
          type: 'video',
          url,
          name: file.name,
          mimeType: file.type,
        });
      } else if (file.type === 'image/gif') {
        const url = await readFileAsDataUrl(file);
        added.push({
          id: uid('att'),
          type: 'gif',
          url,
          name: file.name,
          mimeType: file.type,
        });
      } else if (file.type.startsWith('image/')) {
        const url = await compressImageToBase64(file, 960, 0.82);
        added.push({
          id: uid('att'),
          type: 'image',
          url,
          name: file.name,
          mimeType: file.type,
        });
      } else {
        const url = await readFileAsDataUrl(file);
        added.push({
          id: uid('att'),
          type: 'file',
          url,
          name: file.name,
          mimeType: file.type,
        });
      }
    }
    setPendingAttachments((prev) => [...prev, ...added]);
    e.target.value = '';
  };

  const handleUploadCustomGif = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = file.type === 'image/gif'
      ? await readFileAsDataUrl(file)
      : await compressImageToBase64(file, 640, 0.85);
    const titleStr = file.name.replace(/\.[^.]+$/, '');
    updateSocial((s) => ({
      ...s,
      gifLibrary: [
        {
          id: uid('gif'),
          title: titleStr,
          tags: ['custom', titleStr.toLowerCase()],
          url,
          isCustom: true,
        },
        ...s.gifLibrary,
      ],
    }));
    showToast(`Added "${titleStr}" to GIF library`);
    e.target.value = '';
  };

  const renderMarkdownContent = (text: string) => {
    if (!text) return null;
    const lines = text.split('\n');
    return lines.map((line, li) => {
      // Tokenize inline markdown: **bold**, *italic*, `code`, @mention, #channel
      const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|@[a-zA-Z0-9_-]+|#[a-zA-Z0-9_-]+)/g);
      return (
        <p key={li} className={li > 0 ? 'mt-1' : ''}>
          {parts.map((part, pi) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong key={pi} className="font-semibold text-neutral-900 dark:text-neutral-50">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
              return <em key={pi}>{part.slice(1, -1)}</em>;
            }
            if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
              return (
                <code
                  key={pi}
                  className="px-1 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] font-mono text-[12px] text-neutral-800 dark:text-[#ECECEF]"
                >
                  {part.slice(1, -1)}
                </code>
              );
            }
            if (part.startsWith('@') && part.length > 1) {
              const handle = part.slice(1).toLowerCase();
              const matchedUser = Object.values(social.users).find(
                (u) => u.handle.toLowerCase() === handle
              );
              return (
                <button
                  key={pi}
                  type="button"
                  onClick={() => matchedUser && openUserProfile(matchedUser.id, false)}
                  className="px-1 py-0.2 rounded bg-blue-500/12 text-blue-700 dark:text-blue-300 font-medium hover:underline"
                >
                  {part}
                </button>
              );
            }
            if (part.startsWith('#') && part.length > 1) {
              return (
                <span
                  key={pi}
                  className="px-1 py-0.2 rounded bg-neutral-200/80 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] font-medium"
                >
                  {part}
                </span>
              );
            }
            return <React.Fragment key={pi}>{part}</React.Fragment>;
          })}
        </p>
      );
    });
  };

  const renderEmbed = (embed: MessageEmbed, idx: number) => {
    const accent = embed.color || 'var(--accent)';
    const poll = embed.pollData;
    const totalPollVotes = poll
      ? poll.options.reduce((acc, o) => acc + o.votes.length, 0)
      : 0;

    return (
      <div
        key={idx}
        className="mt-2 max-w-lg rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/90 dark:bg-[#1C1C20] overflow-hidden"
      >
        {/* Subtle top accent bar instead of thick left border */}
        <div className="h-0.5 w-full" style={{ backgroundColor: accent }} />
        <div className="p-3.5 space-y-2">
          {embed.author && (
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
              {embed.author.icon && <span>{embed.author.icon}</span>}
              <span>{embed.author.name}</span>
            </div>
          )}
          {embed.title && (
            <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
              {embed.title}
            </div>
          )}
          {embed.description && (
            <div className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
              {renderMarkdownContent(embed.description)}
            </div>
          )}

          {poll && (
            <div className="space-y-2 pt-1">
              {poll.options.map((opt) => {
                const count = opt.votes.length;
                const pct = totalPollVotes > 0 ? Math.round((count / totalPollVotes) * 100) : 0;
                const voted = opt.votes.includes(social.currentUserId);
                return (
                  <div key={opt.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-medium ${
                          voted
                            ? 'text-neutral-900 dark:text-white'
                            : 'text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {opt.label} {voted && <span className="text-[11px] text-emerald-600 dark:text-emerald-400">✓</span>}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-[#232329] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: voted ? accent : '#9ca3af',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {embed.fields && embed.fields.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {embed.fields.map((f, fi) => (
                <div
                  key={fi}
                  className={f.inline ? '' : 'sm:col-span-2'}
                >
                  <div className="text-[11px] font-semibold text-neutral-500 dark:text-[#9A9AA6]">
                    {f.name}
                  </div>
                  <div className="text-xs text-neutral-800 dark:text-[#ECECEF] mt-0.5">
                    {f.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {embed.imageUrl && (
            <img
              src={embed.imageUrl}
              alt={embed.title || 'Embed visual'}
              referrerPolicy="no-referrer"
              className="mt-2 rounded-lg max-h-60 w-full object-cover border border-neutral-200 dark:border-[#27272E]"
            />
          )}

          {embed.footer && (
            <div className="pt-1.5 border-t border-neutral-200/70 dark:border-[#27272E] text-[11px] text-neutral-400">
              {embed.footer}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderMessageRow = (msg: ChatMessage, inThread = false) => {
    const author = social.users[msg.authorId];
    const isOwn = msg.authorId === social.currentUserId;
    const roleColor = getAuthorRoleColor(msg.authorId);
    const roleName = getAuthorRoleName(msg.authorId);
    const replyTarget = msg.replyToId
      ? allMessages.find((m) => m.id === msg.replyToId)
      : null;
    const replyAuthor = replyTarget ? social.users[replyTarget.authorId] : null;
    const threadCount = threadCountByParent[msg.id] || 0;

    return (
      <div
        key={msg.id}
        className={`group relative rounded-2xl px-3.5 py-2.5 hover:bg-neutral-50/90 dark:hover:bg-[#19191E] transition-colors ${
          msg.pinned ? 'bg-amber-50/45 dark:bg-amber-950/15 ring-1 ring-amber-400/20' : ''
        }`}
      >
        {/* Reply Reference */}
        {replyTarget && (
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-[#9A9AA6] mb-1 ml-11 truncate">
            <CornerUpLeft className="w-3 h-3 shrink-0" />
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              {replyAuthor?.displayName || 'Unknown'}
            </span>
            <span className="truncate opacity-80">{replyTarget.content || 'Attachment'}</span>
          </div>
        )}

        <div className="flex items-start gap-3">
          <button
            type="button"
            aria-label={`View profile of ${author?.displayName || 'User'}`}
            onClick={() => author && openUserProfile(author.id, false)}
            className="mt-0.5 shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          >
            <UserAvatar user={author} size={compact ? 'sm' : 'md'} showStatus={false} />
          </button>

          <div className="min-w-0 flex-1">
            {/* Author Header */}
            <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
              <button
                type="button"
                onClick={() => author && openUserProfile(author.id, false)}
                className="text-sm font-semibold hover:underline"
                style={{ color: roleColor || undefined }}
              >
                {author?.displayName || 'Unknown'}
              </button>
              {author?.isBot && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.2 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300">
                  <Bot className="w-2.5 h-2.5" />
                  BOT
                </span>
              )}
              {!author?.isBot && roleName && !compact && (
                <span className="text-[11px] text-neutral-400">{roleName}</span>
              )}
              <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                {formatMessageTime(msg.createdAt)}
              </span>
              {msg.editedAt && (
                <span className="text-[10px] text-neutral-400">(edited)</span>
              )}
              {msg.pinned && (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 dark:text-amber-400">
                  <Pin className="w-2.5 h-2.5" />
                  Pinned
                </span>
              )}
              {msg.savedToWorkspace && (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                  Saved to OS
                </span>
              )}
            </div>

            {/* Body or Inline Edit */}
            {editingMsgId === msg.id ? (
              <div className="mt-1.5 space-y-1.5">
                <textarea
                  value={editingContent}
                  onChange={(e) => setEditingContent(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-neutral-300 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] px-2.5 py-1.5 text-sm text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
                />
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      editChatMessage(conversationId, msg.id, editingContent);
                      setEditingMsgId(null);
                    }}
                    className="px-2.5 py-1 rounded-md text-white font-medium"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingMsgId(null)}
                    className="px-2 py-1 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-[13.5px] leading-relaxed text-neutral-800 dark:text-[#ECECEF] break-words mt-0.5">
                {renderMarkdownContent(msg.content)}
              </div>
            )}

            {/* Attachments */}
            {msg.attachments.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {msg.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] bg-neutral-100 dark:bg-[#1C1C20] max-w-sm"
                  >
                    {att.type === 'video' ? (
                      <video
                        src={att.url}
                        controls
                        className="max-h-64 w-full object-contain bg-black"
                      />
                    ) : att.type === 'image' || att.type === 'gif' ? (
                      <img
                        src={att.url}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="max-h-64 w-auto object-cover"
                      />
                    ) : (
                      <a
                        href={att.url}
                        download={att.name}
                        className="flex items-center gap-2 px-3 py-2 text-xs text-neutral-700 dark:text-[#ECECEF] hover:underline"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{att.name}</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Rich Embeds */}
            {msg.embeds && msg.embeds.map((em, i) => renderEmbed(em, i))}

            {/* Embedded Live Inline Database */}
            {msg.embeddedDatabaseId && state.databases[msg.embeddedDatabaseId] && (
              <div className="mt-2.5 rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] px-3.5 py-2 shadow-xs overflow-x-auto">
                <DatabaseView databaseId={msg.embeddedDatabaseId} isLinked />
              </div>
            )}

            {/* Embedded Interactive Whiteboard */}
            {msg.embeddedWhiteboard && (
              <div className="mt-2.5 max-w-2xl">
                <WhiteboardBlock
                  compact
                  title="Shared Whiteboard"
                  data={msg.embeddedWhiteboard}
                  onChange={(nextData) => updateEmbeddedWhiteboard(msg.id, nextData)}
                />
              </div>
            )}

            {/* Interactive Bot Action Row */}
            {msg.components && msg.components.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {msg.components.map((comp) => {
                  if (comp.kind === 'select' && comp.options) {
                    return (
                      <select
                        key={comp.id}
                        aria-label={comp.label || 'Select option'}
                        onChange={(e) => {
                          if (e.target.value) {
                            triggerBotInteraction(conversationId, msg.id, `${comp.customId}:${e.target.value}`);
                          }
                        }}
                        defaultValue=""
                        className="text-xs px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1c1c20] text-neutral-800 dark:text-[#ECECEF]"
                      >
                        <option value="" disabled>
                          {comp.label || 'Choose an option...'}
                        </option>
                        {comp.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    );
                  }
                  const btnStyle =
                    comp.style === 'primary'
                      ? 'bg-[var(--accent)] text-white border-transparent hover:opacity-90'
                      : comp.style === 'success'
                      ? 'bg-emerald-600 text-white border-transparent hover:bg-emerald-700'
                      : comp.style === 'danger'
                      ? 'bg-red-600 text-white border-transparent hover:bg-red-700'
                      : 'bg-white dark:bg-[#1d1d22] text-neutral-800 dark:text-[#ECECEF] border-neutral-200 dark:border-[#27272E] hover:bg-neutral-100 dark:hover:bg-[#232329]';
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => triggerBotInteraction(conversationId, msg.id, comp.customId)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${btnStyle}`}
                    >
                      {comp.emoji && <span>{comp.emoji}</span>}
                      <span>{comp.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Reactions */}
            {msg.reactions.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {msg.reactions.map((rx) => {
                  const active = rx.userIds.includes(social.currentUserId);
                  return (
                    <button
                      key={rx.emoji}
                      type="button"
                      onClick={() => toggleMessageReaction(conversationId, msg.id, rx.emoji)}
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs border transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                          : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]'
                      }`}
                    >
                      <FluentEmoji emoji={rx.emoji} size={16} />
                      <span className="font-mono text-[11px] tabular-nums">{rx.userIds.length}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Thread Indicator */}
            {!inThread && threadCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  updateSocial((s) => ({ ...s, activeThreadMessageId: msg.id }), false)
                }
                className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>
                  {threadCount} {threadCount === 1 ? 'reply' : 'replies'} in thread
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Floating Mini-Pill Hover Action Bar */}
        <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute right-3 -top-3 flex items-center gap-0.5 rounded-full border border-neutral-200 dark:border-[#27272E] bg-white/95 dark:bg-[#1C1C20]/95 backdrop-blur-xs shadow-md px-1 py-0.5 z-10">
          <div className="relative">
            <button
              type="button"
              aria-label="Add reaction"
              title="Add reaction"
              onClick={() => setReactPickerForId(reactPickerForId === msg.id ? null : msg.id)}
              className="p-1.5 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              <Smile className="w-3.5 h-3.5" />
            </button>
            {reactPickerForId === msg.id && (
              <div className="absolute right-0 top-full mt-1 flex items-center gap-0.5 p-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] shadow-lg z-20">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      toggleMessageReaction(conversationId, msg.id, emoji);
                      setReactPickerForId(null);
                    }}
                    className="w-7 h-7 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] flex items-center justify-center transition-transform hover:scale-110"
                  >
                    <FluentEmoji emoji={emoji} size={20} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {!inThread && (
            <>
              <button
                type="button"
                aria-label="Reply"
                title="Reply"
                onClick={() => {
                  setReplyToId(msg.id);
                  composerRef.current?.focus();
                }}
                className="p-1.5 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <CornerUpLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Open thread"
                title="Start or open thread"
                onClick={() =>
                  updateSocial((s) => ({ ...s, activeThreadMessageId: msg.id }), false)
                }
                className="p-1.5 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <MessageSquare className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={msg.pinned ? 'Unpin message' : 'Pin message'}
                title={msg.pinned ? 'Unpin message' : 'Pin message'}
                onClick={() => togglePinMessage(conversationId, msg.id)}
                className={`p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] ${
                  msg.pinned
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            aria-label="Save to Workspace"
            title="Save message to Private OS Workspace"
            onClick={() => saveMessageToWorkspace(msg)}
            className="p-1.5 rounded text-neutral-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-neutral-100 dark:hover:bg-[#232329]"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
          </button>

          {isOwn && (
            <>
              <button
                type="button"
                aria-label="Edit message"
                title="Edit message"
                onClick={() => {
                  setEditingMsgId(msg.id);
                  setEditingContent(msg.content);
                }}
                className="p-1.5 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Delete message"
                title="Delete message"
                onClick={() => deleteChatMessage(conversationId, msg.id)}
                className="p-1.5 rounded text-neutral-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const filteredGifs = social.gifLibrary.filter((g) => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const serverEmojis = server?.customEmojis || [];

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden bg-white dark:bg-[#111113]">
      <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Main Chat Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Optional Sub-header bar (pins filter & topic — server channels only) */}
        {!compact && Boolean(serverId) && (topic || pinnedCount > 0) && (
          <div className="border-b border-neutral-200/70 dark:border-[#27272E]/70 bg-neutral-50/50 dark:bg-[#141417] shrink-0">
            <div className="max-w-4xl mx-auto w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-2">
              <div className="min-w-0 flex items-center gap-2">
                {topic ? (
                  <span className="text-xs text-neutral-500 dark:text-[#9A9AA6] truncate">
                    {topic}
                  </span>
                ) : (
                  <span className="text-xs text-neutral-400">Pinned messages available</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowPinnedOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                    showPinnedOnly
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                      : 'text-neutral-500 hover:bg-neutral-200/60 dark:hover:bg-[#232329]'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                  <span className="tabular-nums">{pinnedCount} Pinned</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Airy Centered Messages Stream */}
        <div className="flex-1 overflow-y-auto">
          <div className={`${compact ? 'px-2 py-3 space-y-1.5' : 'max-w-4xl mx-auto w-full px-4 sm:px-6 py-5 space-y-2.5'}`}>
            {mainMessages.length === 0 ? (
              <div className="min-h-[45vh] flex flex-col items-center justify-center p-8 text-center">
                <Sparkles className="w-7 h-7 text-neutral-300 dark:text-neutral-600 mb-2" />
                <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  {showPinnedOnly ? 'No pinned messages yet.' : 'Start the conversation'}
                </p>
                <p className="text-xs text-neutral-400 mt-1 max-w-xs">
                  Type <code className="font-mono">/poll</code>, <code className="font-mono">/wiki</code>, or{' '}
                  <code className="font-mono">/capture</code> to run local client-side bots.
                </p>
              </div>
            ) : (
              mainMessages.map((msg) => renderMessageRow(msg, false))
            )}
            <div ref={listEndRef} />
          </div>
        </div>

        {/* Floating Pill Composer Area */}
        <div className={`${compact ? 'px-3 pb-3 pt-1' : 'max-w-4xl mx-auto w-full px-4 sm:px-6 pb-4 pt-2'} shrink-0 relative`}>
          {/* Slash Command Autocomplete Popover */}
          {slashCommands.length > 0 && (
            <div className="absolute left-4 sm:left-6 right-4 sm:right-6 bottom-full mb-2 rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] shadow-2xl overflow-hidden z-30">
              <div className="px-3 py-1.5 border-b border-neutral-200/80 dark:border-[#27272E] flex items-center justify-between text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
                <span>Bot Slash Commands</span>
                <span>Tab / Enter to insert</span>
              </div>
              <div className="max-h-56 overflow-y-auto p-1">
                {slashCommands.map((item, idx) => (
                  <button
                    key={`${item.bot.id}_${item.command.name}`}
                    type="button"
                    onMouseEnter={() => setSlashIndex(idx)}
                    onClick={() => {
                      const argHint = item.command.args.length > 0 ? ' ' : '';
                      setDraft(`/${item.command.name}${argHint}`);
                      composerRef.current?.focus();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left transition-colors ${
                      idx === slashIndex
                        ? 'bg-neutral-100 dark:bg-[#232329]'
                        : 'hover:bg-neutral-50 dark:hover:bg-[#232329]/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-neutral-900 dark:text-white">
                          /{item.command.name}
                        </span>
                        {item.command.args.map((a) => (
                          <span
                            key={a.name}
                            className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-200/70 dark:bg-neutral-700/70 text-neutral-600 dark:text-neutral-300"
                          >
                            {a.name}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate mt-0.5">
                        {item.command.description}
                      </p>
                    </div>
                    <span className="text-[11px] text-neutral-400 shrink-0">
                      {item.bot.avatar} {item.bot.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* GIF & Emoji Picker Popover */}
          {pickerTab !== 'none' && (
            <div className="absolute right-4 bottom-full mb-1.5 w-80 max-w-[calc(100%-2rem)] rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1c1c21] shadow-xl overflow-hidden z-30">
              <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-200 dark:border-[#27272E]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPickerTab('gif')}
                    className={`px-2 py-1 rounded-md text-xs font-medium ${
                      pickerTab === 'gif'
                        ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                        : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]'
                    }`}
                  >
                    GIFs
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerTab('emoji')}
                    className={`px-2 py-1 rounded-md text-xs font-medium ${
                      pickerTab === 'emoji'
                        ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                        : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]'
                    }`}
                  >
                    Emojis
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Close picker"
                  onClick={() => setPickerTab('none')}
                  className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {pickerTab === 'gif' ? (
                <div className="p-2.5 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="Search offline GIFs..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => customGifInputRef.current?.click()}
                      className="px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] text-[11px] font-medium hover:bg-neutral-100 dark:hover:bg-[#232329] shrink-0"
                    >
                      + Upload
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto">
                    {filteredGifs.map((gif) => (
                      <button
                        key={gif.id}
                        type="button"
                        onClick={() => {
                          sendChatMessage(conversationId, {
                            content: '',
                            attachments: [
                              {
                                id: uid('att'),
                                type: 'gif',
                                url: gif.url,
                                name: gif.title,
                              },
                            ],
                            serverId,
                          });
                          setPickerTab('none');
                        }}
                        className="group relative rounded-lg overflow-hidden border border-neutral-200 dark:border-[#27272E] hover:border-[var(--accent)] text-left"
                      >
                        <img
                          src={gif.url}
                          alt={gif.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-20 object-cover"
                        />
                        <div className="px-1.5 py-1 text-[10px] font-medium truncate bg-white dark:bg-[#151518] text-neutral-700 dark:text-neutral-300">
                          {gif.title}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="border-t border-neutral-200/70 dark:border-[#27272E]">
                  <FluentEmojiPicker
                    compact
                    customEmojis={serverEmojis}
                    onSelect={(em) => {
                      setDraft((d) => `${d}${em}`);
                      composerRef.current?.focus();
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Reply Banner */}
          {replyToId && (() => {
            const target = allMessages.find((m) => m.id === replyToId);
            const tAuthor = target ? social.users[target.authorId] : null;
            return (
              <div className="flex items-center justify-between px-3 py-1.5 mb-1 rounded-t-lg bg-neutral-100 dark:bg-[#232329]/80 text-xs text-neutral-600 dark:text-neutral-300">
                <span className="truncate">
                  Replying to <strong>{tAuthor?.displayName || 'message'}</strong>: {target?.content}
                </span>
                <button
                  type="button"
                  aria-label="Cancel reply"
                  onClick={() => setReplyToId(null)}
                  className="p-0.5 text-neutral-400 hover:text-neutral-800 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })()}

          {/* Pending Attachments Preview */}
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2 p-2 rounded-lg bg-neutral-50 dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E]">
              {pendingAttachments.map((att) => (
                <div key={att.id} className="relative group">
                  {att.type === 'video' ? (
                    <div className="h-14 px-2.5 rounded-lg bg-neutral-200 dark:bg-[#232329] flex items-center gap-1.5 text-xs">
                      <Film className="w-4 h-4" />
                      <span className="max-w-[120px] truncate">{att.name}</span>
                    </div>
                  ) : (
                    <img
                      src={att.url}
                      alt={att.name}
                      className="h-14 w-14 rounded-lg object-cover border border-neutral-200 dark:border-[#27272E]"
                    />
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    onClick={() =>
                      setPendingAttachments((prev) => prev.filter((a) => a.id !== att.id))
                    }
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-neutral-900 text-white flex items-center justify-center"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Spawn Workspace / Inline Database / Whiteboard Popover */}
          {spawnMenuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setSpawnMenuOpen(false)} />
              <div className="absolute left-4 bottom-full mb-1.5 w-80 max-w-[calc(100%-2rem)] rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] shadow-2xl p-3 space-y-2.5 z-30">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    Create Workspace / Database
                  </span>
                  <button
                    type="button"
                    aria-label="Close workspace menu"
                    onClick={() => setSpawnMenuOpen(false)}
                    className="p-0.5 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={spawnDbTitle}
                  onChange={(e) => setSpawnDbTitle(e.target.value)}
                  placeholder="Optional title (e.g., Trip Plan, Sprint)..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 focus:outline-none focus:border-[var(--accent)]"
                />

                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-[#666672]">
                    Embed Live Database (All 9 Views)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { type: 'table', label: 'Table' },
                        { type: 'board', label: 'Board' },
                        { type: 'timeline', label: 'Timeline' },
                        { type: 'calendar', label: 'Calendar' },
                        { type: 'chart', label: 'Chart' },
                        { type: 'map', label: 'Map / KPI' },
                      ] as { type: ViewType; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => handleSpawnChatDatabase(opt.type)}
                        className="px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] hover:border-[var(--accent)] hover:text-[var(--accent)] text-xs font-medium text-neutral-700 dark:text-[#ECECEF] transition-colors text-center"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSpawnChatWhiteboard}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90 text-xs font-semibold transition-opacity"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Spawn Interactive Whiteboard</span>
                </button>
              </div>
            </>
          )}

          {/* Floating Obsidian Pill Composer Shell */}
          <div
            data-testid="floating-chat-composer"
            className="flex items-end gap-1.5 rounded-2xl border border-neutral-200/95 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] shadow-lg dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] px-3 py-2.5 focus-within:border-[var(--accent)]/75 transition-all"
          >
            <button
              type="button"
              aria-label="Upload image, GIF, or video"
              title="Attach media"
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 rounded-xl text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="Create Workspace or Database in Chat"
              title="Spawn Inline Workspace / Database or Whiteboard"
              onClick={() => {
                setPickerTab('none');
                setSpawnMenuOpen((v) => !v);
              }}
              className={`p-1.5 rounded-xl transition-colors shrink-0 ${
                spawnMenuOpen
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <Database className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="Insert slash command"
              title="Slash Commands (/poll, /wiki, /capture)"
              onClick={() => {
                setPickerTab('none');
                setSpawnMenuOpen(false);
                setDraft((d) => (d.startsWith('/') ? '' : '/'));
                composerRef.current?.focus();
              }}
              className={`p-1.5 rounded-xl transition-colors shrink-0 ${
                draft.startsWith('/')
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <Slash className="w-3.5 h-3.5" />
            </button>

            <textarea
              ref={composerRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (slashCommands.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSlashIndex((i) => (i + 1) % slashCommands.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSlashIndex((i) => (i - 1 + slashCommands.length) % slashCommands.length);
                    return;
                  }
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const picked = slashCommands[slashIndex];
                    if (picked) setDraft(`/${picked.command.name} `);
                    return;
                  }
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                compact
                  ? 'Message or /command...'
                  : `Write to ${title || 'conversation'} — or type / for commands`
              }
              className="flex-1 bg-transparent resize-none text-sm text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672] focus:outline-none max-h-32 py-1 px-1"
            />

            <button
              type="button"
              aria-label="Open GIF picker"
              title="GIFs"
              onClick={() => setPickerTab(pickerTab === 'gif' ? 'none' : 'gif')}
              className={`px-2 py-1 rounded-xl text-[11px] font-bold tracking-tight transition-colors shrink-0 ${
                pickerTab === 'gif'
                  ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              GIF
            </button>

            <button
              type="button"
              aria-label="Open emoji picker"
              title="Fluent Emojis"
              onClick={() => setPickerTab(pickerTab === 'emoji' ? 'none' : 'emoji')}
              className={`p-1.5 rounded-xl transition-colors shrink-0 ${
                pickerTab === 'emoji'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <Smile className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="Send message"
              onClick={handleSend}
              disabled={!draft.trim() && pendingAttachments.length === 0}
              className="p-2 rounded-xl text-white disabled:opacity-35 transition-opacity shrink-0 shadow-xs"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*"
            className="hidden"
            onChange={handleAttachFiles}
          />
          <input
            ref={customGifInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleUploadCustomGif}
          />
        </div>
      </div>

      {/* Right-Side Thread Panel */}
      {!compact && activeThreadParent && (
        <aside className="w-80 shrink-0 border-l border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#151518] flex flex-col h-full">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-neutral-200 dark:border-[#27272E]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-[#ECECEF]">
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Thread</span>
            </div>
            <button
              type="button"
              aria-label="Close thread"
              onClick={() => updateSocial((s) => ({ ...s, activeThreadMessageId: null }), false)}
              className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-2">
            <div className="pb-2 border-b border-neutral-200/80 dark:border-[#27272E]">
              {renderMessageRow(activeThreadParent, true)}
            </div>
            <div className="pt-2 space-y-0.5">
              {threadMessages.length === 0 ? (
                <p className="px-4 py-6 text-xs text-center text-neutral-400">
                  No replies yet. Add one below.
                </p>
              ) : (
                threadMessages.map((tm) => renderMessageRow(tm, true))
              )}
            </div>
          </div>

          <div className="p-2.5 border-t border-neutral-200 dark:border-[#27272E]">
            <div className="flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1c1c21] px-2.5 py-1.5">
              <input
                type="text"
                value={threadDraft}
                onChange={(e) => setThreadDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSendThread();
                  }
                }}
                placeholder="Reply in thread..."
                className="flex-1 bg-transparent text-xs text-neutral-900 dark:text-[#ECECEF] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Send thread reply"
                onClick={handleSendThread}
                disabled={!threadDraft.trim()}
                className="p-1 rounded text-white disabled:opacity-35"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Send className="w-3 h-3" />
              </button>
            </div>
          </div>
        </aside>
      )}
      </div>
    </div>
  );
};
