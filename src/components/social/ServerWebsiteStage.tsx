import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Download,
  Edit3,
  Eye,
  FileCode2,
  FileText,
  FolderArchive,
  Globe,
  Lock,
  Shield,
  Users,
  Vote,
} from 'lucide-react';
import { Server } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { canEditServerWebsite } from '../../engine/socialActions';
import { toggleForumPollVote } from '../../engine/forum';
import {
  generateServerWebsiteHtml,
  generateServerWebsiteMarkdown,
  generateServerWebsiteZip,
  triggerFileDownload,
} from '../../utils/export';
import { BlockEditor } from '../editor/BlockEditor';
import { FluentEmoji } from '../FluentEmoji';
import { DeliberativePollCard } from './DeliberativePollCard';

interface ServerWebsiteStageProps {
  server: Server;
}

export const ServerWebsiteStage: React.FC<ServerWebsiteStageProps> = ({ server }) => {
  const {
    state,
    updateSocial,
    enterServerChannel,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const [isEditing, setIsEditing] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const websitePage = server.websitePageId ? state.pages[server.websitePageId] : null;
  const canEdit = social ? canEditServerWebsite(server, social.currentUserId) : false;

  const publicDeliberativeItems = useMemo(() => {
    if (!social) return [];
    const list: { channelId: string; channelName: string; post: import('../../types/workspace').ForumPost }[] = [];
    for (const ch of server.channels) {
      if (ch.type !== 'democratic' || ch.isPublic === false) continue;
      for (const post of social.forumPosts?.[ch.id] || []) {
        list.push({ channelId: ch.id, channelName: ch.name, post });
      }
    }
    return list;
  }, [social, server]);

  if (!social || !websitePage) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-xs text-neutral-500 dark:text-[#9A9AA6]">
        <Globe className="w-7 h-7 text-neutral-400 mb-2" />
        <p>Server website page is initializing...</p>
      </div>
    );
  }

  const memberCount = Object.keys(server.memberRoles || {}).length;
  const followerCount = (server.followerIds || []).length;
  const isFollowing = (server.followerIds || []).includes(social.currentUserId);

  const renderablePage = isEditing && canEdit
    ? { ...websitePage, style: { ...websitePage.style, locked: false } }
    : { ...websitePage, style: { ...websitePage.style, locked: true } };

  const slug = (server.handle || server.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/^-|-$/g, '');

  const handleToggleFollow = () => {
    updateSocial((s) => {
      const target = s.servers[server.id];
      if (!target) return s;
      const list = target.followerIds || [];
      const next = list.includes(s.currentUserId)
        ? list.filter((id) => id !== s.currentUserId)
        : [...list, s.currentUserId];
      return {
        ...s,
        servers: {
          ...s.servers,
          [server.id]: { ...target, followerIds: next },
        },
      };
    });
    showToast(isFollowing ? `Unfollowed ${server.name}` : `Following ${server.name}`);
  };

  const handleExportMarkdown = () => {
    setExportMenuOpen(false);
    const md = generateServerWebsiteMarkdown(server, websitePage, state);
    triggerFileDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${slug}-website.md`);
    showToast(`Exported ${server.name} website as Markdown`);
  };

  const handleExportHtml = async () => {
    setExportMenuOpen(false);
    setExporting(true);
    try {
      const html = await generateServerWebsiteHtml(server, websitePage, state);
      triggerFileDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), `${slug}-website.html`);
      showToast(`Exported ${server.name} standalone HTML website`);
    } finally {
      setExporting(false);
    }
  };

  const handleExportZip = async () => {
    setExportMenuOpen(false);
    setExporting(true);
    try {
      const zip = await generateServerWebsiteZip(server, websitePage, state);
      triggerFileDownload(
        new Blob([zip.buffer as ArrayBuffer], { type: 'application/zip' }),
        `${slug}-website.zip`
      );
      showToast(`Exported ${server.name} portable website bundle (.zip)`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-white dark:bg-[#111113]">
      {/* Full-Bleed Server Website Hero Banner */}
      <div className="border-b border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518]">
        <div className="h-36 sm:h-44 w-full relative" style={{ background: server.banner }}>
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
          <div className="max-w-4xl mx-auto h-full px-6 sm:px-10 flex items-start justify-end pt-4 relative z-10">
            <div className="flex items-center gap-2">
              {/* Export Server Website Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => setExportMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-black/50 hover:bg-black/70 text-white border border-white/15 backdrop-blur-sm transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exporting ? 'Exporting...' : 'Export Website'}</span>
                  <ChevronDown className="w-3 h-3 opacity-80" />
                </button>

                {exportMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setExportMenuOpen(false)} />
                    <div className="absolute right-0 top-full mt-1.5 w-60 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-1.5 z-40">
                      <button
                        type="button"
                        onClick={handleExportMarkdown}
                        className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
                      >
                        <FileText className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF]">
                            Markdown (.md)
                          </div>
                          <div className="text-[11px] text-neutral-400 dark:text-[#9A9AA6]">
                            Clean frontmatter + live polls
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportHtml}
                        className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
                      >
                        <FileCode2 className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF]">
                            Standalone HTML (.html)
                          </div>
                          <div className="text-[11px] text-neutral-400 dark:text-[#9A9AA6]">
                            Offline self-contained site snapshot
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportZip}
                        className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
                      >
                        <FolderArchive className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF]">
                            Portable Website (.zip)
                          </div>
                          <div className="text-[11px] text-neutral-400 dark:text-[#9A9AA6]">
                            HTML + Markdown + site metadata
                          </div>
                        </div>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Role-Gated Edit Website Button */}
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setIsEditing((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors ${
                    isEditing
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-white/95 hover:bg-white text-neutral-900'
                  }`}
                >
                  {isEditing ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Done Editing</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Website</span>
                    </>
                  )}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-black/45 text-neutral-200 border border-white/10 backdrop-blur-sm">
                  <Lock className="w-3 h-3" />
                  <span>Read-Only</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Identity & Tagline Row */}
        <div className="max-w-4xl mx-auto px-6 sm:px-10 pb-6 -mt-8 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4 min-w-0">
              <div
                className="w-16 h-16 rounded-2xl border-4 border-white dark:border-[#151518] shadow-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: server.accentColor }}
              >
                <FluentEmoji emoji={server.icon || server.shortCode} size={32} />
              </div>
              <div className="min-w-0 pb-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-[#ECECEF] truncate">
                    {server.name}
                  </h1>
                  <span className="text-xs font-mono text-neutral-500 dark:text-[#9A9AA6]">
                    @{server.handle || slug}
                  </span>
                </div>
                <div className="text-xs text-neutral-500 dark:text-[#9A9AA6] flex items-center gap-2 flex-wrap mt-0.5 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Globe className="w-3 h-3" /> Public Website
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3" /> {memberCount} members
                  </span>
                  <span>·</span>
                  <span>{followerCount} followers</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleFollow}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  isFollowing
                    ? 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF]'
                    : 'border-transparent text-white'
                }`}
                style={!isFollowing ? { backgroundColor: server.accentColor } : undefined}
              >
                {isFollowing && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                <span>{isFollowing ? 'Following' : 'Follow'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateSocial((s) => ({ ...s, serverSettingsServerId: server.id }), false)
                }
                title="Manage Edit Website Role Permissions"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]"
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Permissions</span>
              </button>
            </div>
          </div>

          {/* Editable Hero Tagline */}
          <div className="mt-4">
            {isEditing && canEdit ? (
              <input
                type="text"
                aria-label="Server website tagline"
                value={server.websiteTagline || ''}
                onChange={(e) =>
                  updateSocial((s) => ({
                    ...s,
                    servers: {
                      ...s.servers,
                      [server.id]: { ...s.servers[server.id], websiteTagline: e.target.value },
                    },
                  }))
                }
                placeholder="Write a concise public tagline for your server's front page..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--accent)]/60 bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF] focus:outline-none"
              />
            ) : (
              <p className="text-sm text-neutral-600 dark:text-[#9A9AA6] leading-relaxed max-w-2xl">
                {server.websiteTagline || server.description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Edit Mode Helper Strip */}
      {isEditing && canEdit && (
        <div className="border-b border-[var(--accent)]/25 bg-[var(--accent-soft)] px-6 py-2">
          <div className="max-w-4xl mx-auto px-0 sm:px-4 flex items-center justify-between gap-2 text-xs text-neutral-800 dark:text-[#ECECEF]">
            <span>
              <strong>Collaborative Website Builder active</strong> — type <code className="font-mono">/</code> to insert headings, columns, callouts, images, or databases.
            </span>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="font-semibold text-[var(--accent)] hover:underline shrink-0"
            >
              Preview Public View
            </button>
          </div>
        </div>
      )}

      {/* Main Collaborative Folio OS Page Content */}
      <div className="max-w-4xl mx-auto px-6 sm:px-10 py-8 space-y-10 pb-24">
        <section aria-label="Server Website Content">
          <BlockEditor page={renderablePage} />
        </section>

        {/* Featured Public Deliberations & Interactive Polls */}
        {publicDeliberativeItems.length > 0 && (
          <section
            aria-label="Public Deliberations and Polls"
            className="pt-8 border-t border-neutral-200 dark:border-[#27272E] space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-2">
                  <Vote className="w-4 h-4 text-[var(--accent)]" />
                  <span>Open Deliberations &amp; Live Polls</span>
                </h2>
                <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                  Public votes surfaced directly from this server&apos;s open democratic channels.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  enterServerChannel(server.id, publicDeliberativeItems[0].channelId)
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
              >
                <span>Open Forum</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {publicDeliberativeItems.map(({ channelId, channelName, post }) => (
                <div
                  key={`site_poll_${post.id}`}
                  className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-[var(--accent)]">[{post.flair}]</span>
                      <span className="text-neutral-400 dark:text-[#666672] font-mono">
                        {channelName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => enterServerChannel(server.id, channelId)}
                      className="inline-flex items-center gap-1 text-xs text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] shrink-0"
                    >
                      <span>Join thread</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>

                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    {post.title}
                  </h3>

                  {post.poll && (
                    <DeliberativePollCard
                      poll={post.poll}
                      currentUserId={social.currentUserId}
                      compact
                      onVote={(optionId) => {
                        updateSocial((s) => ({
                          ...s,
                          forumPosts: {
                            ...(s.forumPosts || {}),
                            [channelId]: (s.forumPosts?.[channelId] || []).map((fp) =>
                              fp.id === post.id
                                ? toggleForumPollVote(fp, optionId, s.currentUserId)
                                : fp
                            ),
                          },
                        }));
                        showToast('Recorded vote on Server Website');
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
