import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Info,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  EmojiAnimationMode,
  GlobalVariable,
  NotionBridgeConfig,
  PeekMode,
  TrajectoryMilestone,
} from '../types/workspace';
import { useWorkspace } from '../store/WorkspaceContext';
import { uid } from '../utils/id';
import { FluentEmoji } from './FluentEmoji';
import {
  loadNotionBridgeConfig,
  saveNotionBridgeConfig,
  testAndSyncNotionWiki,
} from '../utils/notionBridge';

const ACCENT_PRESETS = [
  { name: 'Cobalt', hex: '#2563eb' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Amber', hex: '#d9730d' },
  { name: 'Crimson', hex: '#dc2626' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Slate', hex: '#334155' },
];

export const SettingsConsole: React.FC = () => {
  const {
    state,
    settingsOpen,
    setSettingsOpen,
    settingsTab,
    setSettingsTab,
    updateSettings,
    updateSocial,
    loadFullDemoOS,
    resetWorkspace,
    showToast,
  } = useWorkspace();

  const [newVarName, setNewVarName] = useState('');
  const [newVarValue, setNewVarValue] = useState('');
  const [newVarType, setNewVarType] = useState<GlobalVariable['type']>('number');

  // Notion Bridge & API local config state
  const [notionCfg, setNotionCfg] = useState<NotionBridgeConfig>(() => loadNotionBridgeConfig());
  const [showApiKey, setShowApiKey] = useState(false);
  const [showNotionGuide, setShowNotionGuide] = useState(false);
  const [syncingNotion, setSyncingNotion] = useState(false);
  const [notionResult, setNotionResult] = useState<{
    ok: boolean;
    mode: 'live' | 'offline_fallback';
    message: string;
  } | null>(null);

  // About & Trajectory editorial state
  const [editingAbout, setEditingAbout] = useState(false);
  const [newMilestoneQuarter, setNewMilestoneQuarter] = useState('');
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDesc, setNewMilestoneDesc] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectIcon, setNewProjectIcon] = useState('🧭');
  const [newProjectSummary, setNewProjectSummary] = useState('');

  useEffect(() => {
    if (settingsOpen) {
      setNotionCfg(loadNotionBridgeConfig());
    }
  }, [settingsOpen]);

  if (!settingsOpen) return null;

  const { settings } = state;
  const about = state.social?.aboutTrajectory;

  const addGlobalVar = () => {
    if (!newVarName.trim()) return;
    updateSettings((s) => ({
      ...s,
      globalVariables: [
        ...s.globalVariables,
        {
          id: uid('var'),
          name: newVarName.trim(),
          value: newVarValue.trim() || (newVarType === 'number' ? '1' : ''),
          type: newVarType,
        },
      ],
    }));
    setNewVarName('');
    setNewVarValue('');
  };

  const handleSaveNotionConfig = (next: NotionBridgeConfig) => {
    setNotionCfg(next);
    saveNotionBridgeConfig(next);
  };

  const handleTestAndSyncNotion = async () => {
    setSyncingNotion(true);
    saveNotionBridgeConfig(notionCfg);
    const res = await testAndSyncNotionWiki(notionCfg);
    const updatedCfg: NotionBridgeConfig = {
      ...notionCfg,
      lastSyncedAt: new Date().toISOString(),
      lastStatus: res.message,
    };
    handleSaveNotionConfig(updatedCfg);
    setNotionResult({ ok: res.ok, mode: res.mode, message: res.message });

    if (res.syncedArticles.length > 0) {
      updateSocial((s) => {
        const existingIds = new Set(s.learning.items.map((it) => it.id));
        const merged = [
          ...s.learning.items.map((it) => {
            const fresh = res.syncedArticles.find((a) => a.id === it.id);
            return fresh || it;
          }),
          ...res.syncedArticles.filter((a) => !existingIds.has(a.id)),
        ];
        return {
          ...s,
          learning: {
            ...s.learning,
            items: merged,
          },
        };
      }, false);
    }

    showToast(res.mode === 'live' ? res.message : 'Offline curriculum active');
    setSyncingNotion(false);
  };

  const cycleMilestoneStatus = (id: string) => {
    const order: TrajectoryMilestone['status'][] = ['Planned', 'In Progress', 'Shipped'];
    updateSocial((s) => ({
      ...s,
      aboutTrajectory: {
        ...s.aboutTrajectory,
        milestones: s.aboutTrajectory.milestones.map((m) =>
          m.id === id
            ? { ...m, status: order[(order.indexOf(m.status) + 1) % order.length] }
            : m
        ),
      },
    }));
  };

  const handleAddMilestone = () => {
    if (!newMilestoneTitle.trim()) return;
    updateSocial((s) => ({
      ...s,
      aboutTrajectory: {
        ...s.aboutTrajectory,
        milestones: [
          ...s.aboutTrajectory.milestones,
          {
            id: uid('ms'),
            quarter: newMilestoneQuarter.trim() || 'Upcoming',
            title: newMilestoneTitle.trim(),
            status: 'Planned',
            description: newMilestoneDesc.trim() || 'Scheduled roadmap milestone.',
          },
        ],
      },
    }));
    setNewMilestoneQuarter('');
    setNewMilestoneTitle('');
    setNewMilestoneDesc('');
    showToast('Added roadmap milestone');
  };

  const handleAddProject = () => {
    if (!newProjectName.trim()) return;
    updateSocial((s) => ({
      ...s,
      aboutTrajectory: {
        ...s.aboutTrajectory,
        projects: [
          ...s.aboutTrajectory.projects,
          {
            id: uid('proj'),
            name: newProjectName.trim(),
            icon: newProjectIcon.trim() || '🧭',
            status: 'Active',
            summary: newProjectSummary.trim() || 'Official platform initiative.',
          },
        ],
      },
    }));
    setNewProjectName('');
    setNewProjectSummary('');
    showToast('Added official project');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Live Settings Console"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Top Modal Header & Tabs */}
        <div className="px-6 pt-4 pb-3 border-b border-neutral-200 dark:border-[#27272E] space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Settings Console
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close settings"
              onClick={() => setSettingsOpen(false)}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              { id: 'workspace', label: 'Workspace', icon: Sliders },
              { id: 'notion', label: 'Notion Bridge & API', icon: Database },
              { id: 'about', label: 'About & Trajectory', icon: Compass },
            ] as const).map((tab) => {
              const Icon = tab.icon;
              const active = settingsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSettingsTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-neutral-900 text-white dark:bg-[#232329] dark:text-[#ECECEF] border border-neutral-900 dark:border-[#3A3A46]'
                      : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Body */}
        <div className="p-6 overflow-y-auto space-y-7 text-sm flex-1 min-h-0">
          {/* ================= TAB 1: WORKSPACE ================= */}
          {settingsTab === 'workspace' && (
            <>
              {/* Demo OS Quick Loader */}
              <section className="p-4 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-2">
                    <Rocket className="w-4 h-4 text-[var(--accent)]" />
                    Explore Complete Relational Workspace
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                    Instantly load Projects, Tasks, and Knowledge Vault databases with two-way Relations, Rollups, Formulas 2.0, Buttons, Synced Blocks, and Automations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadFullDemoOS}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  Load Full Demo OS
                </button>
              </section>

              {/* Workspace Identity & Accents (Theme switcher now lives in top-right Appearance popover •••) */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6]">
                    Workspace Identity &amp; Preferences
                  </h3>
                  <span className="text-[11px] text-neutral-400 dark:text-[#666672]">
                    Light / Obsidian theme toggle lives in the top-right ••• menu
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                      Workspace Title
                    </label>
                    <input
                      type="text"
                      value={settings.workspaceName}
                      onChange={(e) =>
                        updateSettings((s) => ({ ...s, workspaceName: e.target.value }))
                      }
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
                      Database Item Peek Mode
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['side', 'center', 'full'] as PeekMode[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => updateSettings((s) => ({ ...s, peekMode: m }))}
                          className={`py-1.5 rounded-lg border text-xs capitalize ${
                            settings.peekMode === m
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-white font-medium'
                              : 'border-neutral-200 dark:border-[#27272E] text-neutral-500'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
                    Custom Accent Color
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {ACCENT_PRESETS.map((p) => (
                      <button
                        key={p.hex}
                        type="button"
                        title={p.name}
                        aria-label={`Accent ${p.name}`}
                        onClick={() => updateSettings((s) => ({ ...s, accentColor: p.hex }))}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          settings.accentColor.toLowerCase() === p.hex
                            ? 'border-neutral-900 dark:border-white scale-110'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: p.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom hex accent color"
                      value={settings.accentColor}
                      onChange={(e) =>
                        updateSettings((s) => ({ ...s, accentColor: e.target.value }))
                      }
                      className="w-7 h-7 rounded cursor-pointer border border-neutral-200 dark:border-[#27272E] bg-transparent"
                    />
                  </div>
                </div>

                {/* 3D Animated Fluent Emojis Control */}
                <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] flex items-center justify-center shrink-0">
                      <FluentEmoji emoji="🚀" size={24} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        3D Animated Fluent Emojis
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                        Cached offline in IndexedDB &amp; embedded into HTML exports.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1 shrink-0">
                    {([
                      { id: 'always', label: 'Always' },
                      { id: 'hover', label: 'On Hover' },
                      { id: 'off', label: 'Off' },
                    ] as { id: EmojiAnimationMode; label: string }[]).map((opt) => {
                      const active = (settings.emojiAnimation || 'always') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings((s) => ({ ...s, emojiAnimation: opt.id }))}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs transition-colors whitespace-nowrap ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF] font-medium'
                              : 'border-neutral-200 dark:border-[#27272E] text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Live Global Variables for Formulas 2.0 */}
              <section className="space-y-3 pt-4 border-t border-neutral-200 dark:border-[#27272E]">
                <div>
                  <h3 className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6]">
                    Live Global Variables (Accessible in Formulas 2.0 via <code className="font-mono">var(&quot;Name&quot;)</code>)
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Changing any multiplier or value below immediately recalculates dependent database formulas across the workspace.
                  </p>
                </div>

                <div className="border border-neutral-200 dark:border-[#27272E] rounded-xl divide-y divide-neutral-200/70 dark:divide-[#27272E]">
                  {settings.globalVariables.map((v) => (
                    <div key={v.id} className="flex items-center gap-2.5 px-3 py-2 text-xs">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-neutral-900 dark:text-[#ECECEF] truncate">
                          {v.name}
                        </div>
                        {v.description && (
                          <div className="text-[11px] text-neutral-400 truncate">{v.description}</div>
                        )}
                      </div>
                      <input
                        type={v.type === 'number' ? 'number' : 'text'}
                        step="any"
                        aria-label={`Value for ${v.name}`}
                        value={v.value}
                        onChange={(e) =>
                          updateSettings((s) => ({
                            ...s,
                            globalVariables: s.globalVariables.map((gv) =>
                              gv.id === v.id ? { ...gv, value: e.target.value } : gv
                            ),
                          }))
                        }
                        className="w-28 px-2.5 py-1 font-mono tabular-nums rounded border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
                      />
                      <button
                        type="button"
                        aria-label={`Delete variable ${v.name}`}
                        onClick={() =>
                          updateSettings((s) => ({
                            ...s,
                            globalVariables: s.globalVariables.filter((gv) => gv.id !== v.id),
                          }))
                        }
                        className="p-1 text-neutral-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="text"
                    value={newVarName}
                    onChange={(e) => setNewVarName(e.target.value)}
                    placeholder="Variable name"
                    className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
                  />
                  <select
                    value={newVarType}
                    onChange={(e) => setNewVarType(e.target.value as GlobalVariable['type'])}
                    className="px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-neutral-900 dark:text-[#ECECEF]"
                  >
                    <option value="number">Number</option>
                    <option value="text">Text</option>
                    <option value="boolean">Boolean</option>
                  </select>
                  <input
                    type="text"
                    value={newVarValue}
                    onChange={(e) => setNewVarValue(e.target.value)}
                    placeholder="Value"
                    className="w-28 px-2.5 py-1.5 font-mono rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
                  />
                  <button
                    type="button"
                    onClick={addGlobalVar}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-[#232329] text-white dark:text-[#ECECEF] font-medium border border-transparent dark:border-[#3A3A46]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </section>

              {/* Module Visibility & Export Privacy */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-neutral-200 dark:border-[#27272E]">
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6]">
                    Module Visibility Toggles
                  </h3>
                  {(
                    [
                      ['favorites', 'Favorites section in sidebar'],
                      ['databases', 'Database creation tools'],
                      ['automations', 'Database Automations (⚡)'],
                      ['trash', 'Trash bin in sidebar'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between text-xs cursor-pointer py-0.5">
                      <span className="text-neutral-700 dark:text-[#ECECEF]">{label}</span>
                      <input
                        type="checkbox"
                        checked={settings.modules[key]}
                        onChange={(e) =>
                          updateSettings((s) => ({
                            ...s,
                            modules: { ...s.modules, [key]: e.target.checked },
                          }))
                        }
                        className="accent-[var(--accent)] w-4 h-4"
                      />
                    </label>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Export Privacy Controls
                  </h3>
                  <label className="flex items-start justify-between gap-3 text-xs cursor-pointer p-3 rounded-lg border border-neutral-200 dark:border-[#27272E]">
                    <div>
                      <div className="font-medium text-neutral-800 dark:text-[#ECECEF]">
                        Export only Public pages
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Excludes private pages from Single-File HTML snapshots and Markdown ZIP exports.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.exportOnlyPublic}
                      onChange={(e) =>
                        updateSettings((s) => ({ ...s, exportOnlyPublic: e.target.checked }))
                      }
                      className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0"
                    />
                  </label>
                </div>
              </section>
            </>
          )}

          {/* ================= TAB 2: NOTION BRIDGE & API ================= */}
          {settingsTab === 'notion' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] flex items-center justify-center shrink-0">
                    <FluentEmoji emoji="🔗" size={22} />
                  </div>
                  <div className="space-y-1 min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      Notion Official Learning &amp; Proposals Bridge
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] leading-relaxed">
                      Connect your Notion integration token and database IDs to sync Official Learning articles into the Cosmos WikiGraph and route contributor proposals to your Notion Proposals Inbox. Keys stay strictly in browser local storage and are never exported.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowNotionGuide((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  {showNotionGuide ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>{showNotionGuide ? 'Hide Setup Guide' : 'Show 4-Step Notion Setup Guide'}</span>
                </button>

                {showNotionGuide && (
                  <ol className="pl-5 list-decimal space-y-1.5 text-xs text-neutral-600 dark:text-[#9A9AA6] leading-relaxed pt-1 border-t border-neutral-200/80 dark:border-[#27272E]">
                    <li>
                      Open <span className="font-mono text-neutral-800 dark:text-[#ECECEF]">notion.so/profile/integrations</span> and create a new <strong className="text-neutral-800 dark:text-[#ECECEF]">Internal Integration</strong> with Read/Insert Content permissions.
                    </li>
                    <li>
                      Copy the <span className="font-mono text-neutral-800 dark:text-[#ECECEF]">ntn_...</span> secret token and paste it into the Notion API Key field below.
                    </li>
                    <li>
                      In Notion, open your Wiki Courses database and Proposals Inbox database, click <span className="font-mono">••• → Connections</span>, and grant access to your integration.
                    </li>
                    <li>
                      Copy each database&apos;s 32-character ID from its URL, paste below (plus a CORS proxy if calling from a browser), and click <strong className="text-neutral-800 dark:text-[#ECECEF]">Test Connection &amp; Sync Now</strong>.
                    </li>
                  </ol>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                    Notion API Key (Internal Integration Secret)
                  </label>
                  <div className="relative">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      value={notionCfg.apiKey}
                      onChange={(e) =>
                        handleSaveNotionConfig({ ...notionCfg, apiKey: e.target.value })
                      }
                      placeholder="ntn_... or secret_..."
                      className="w-full pl-3 pr-10 py-2 text-xs font-mono rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                    <button
                      type="button"
                      aria-label={showApiKey ? 'Hide Notion API Key' : 'Reveal Notion API Key'}
                      onClick={() => setShowApiKey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF]"
                    >
                      {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                      Official Wiki / Courses Database ID
                    </label>
                    <input
                      type="text"
                      value={notionCfg.wikiDatabaseId}
                      onChange={(e) =>
                        handleSaveNotionConfig({ ...notionCfg, wikiDatabaseId: e.target.value })
                      }
                      placeholder="32-character Notion DB ID"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                      Proposals Inbox Database ID
                    </label>
                    <input
                      type="text"
                      value={notionCfg.proposalsDatabaseId}
                      onChange={(e) =>
                        handleSaveNotionConfig({
                          ...notionCfg,
                          proposalsDatabaseId: e.target.value,
                        })
                      }
                      placeholder="32-character Notion DB ID"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                    Optional CORS Proxy Endpoint (Leave blank for direct Notion v1 API)
                  </label>
                  <input
                    type="url"
                    value={notionCfg.proxyUrl}
                    onChange={(e) =>
                      handleSaveNotionConfig({ ...notionCfg, proxyUrl: e.target.value })
                    }
                    placeholder="https://api.notion.com/v1 (or your self-hosted proxy URL)"
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                  {notionCfg.lastSyncedAt
                    ? `Last checked: ${new Date(notionCfg.lastSyncedAt).toLocaleTimeString()}`
                    : 'Not synced yet — offline curriculum ready'}
                </div>
                <button
                  type="button"
                  disabled={syncingNotion}
                  onClick={handleTestAndSyncNotion}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingNotion ? 'animate-spin' : ''}`} />
                  <span>{syncingNotion ? 'Testing & Syncing...' : 'Test Connection & Sync Now'}</span>
                </button>
              </div>

              {(notionResult || notionCfg.lastStatus) && (
                <div
                  className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
                    notionResult?.mode === 'live'
                      ? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                      : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#151518] text-neutral-700 dark:text-[#ECECEF]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent)]" />
                  <div>{notionResult?.message || notionCfg.lastStatus}</div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 3: ABOUT & TRAJECTORY ================= */}
          {settingsTab === 'about' && about && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent)] font-semibold">
                    Official Site · Mission &amp; Trajectory
                  </div>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
                    {about.missionTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingAbout((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] shrink-0"
                >
                  {editingAbout ? (
                    <>
                      <Save className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Done Editing</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Manifesto</span>
                    </>
                  )}
                </button>
              </div>

              {/* Mission & Manifesto */}
              <section className="p-4 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] space-y-3">
                {editingAbout ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={about.missionTitle}
                      onChange={(e) =>
                        updateSocial((s) => ({
                          ...s,
                          aboutTrajectory: { ...s.aboutTrajectory, missionTitle: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-1.5 text-sm font-semibold rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <textarea
                      rows={3}
                      value={about.missionBody}
                      onChange={(e) =>
                        updateSocial((s) => ({
                          ...s,
                          aboutTrajectory: { ...s.aboutTrajectory, missionBody: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed text-neutral-600 dark:text-[#9A9AA6]">
                    {about.missionBody}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {about.manifestoPoints.map((pt, i) => (
                    <div
                      key={i}
                      className="px-3 py-2.5 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200/80 dark:border-[#27272E] text-xs text-neutral-700 dark:text-[#ECECEF] leading-relaxed flex items-start gap-2"
                    >
                      <span className="font-mono text-[10px] text-[var(--accent)] font-semibold mt-0.5">
                        0{i + 1}
                      </span>
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Growth & Roadmap Trajectory */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-[#9A9AA6]">
                    Growth &amp; Roadmap Trajectory
                  </h4>
                  <span className="text-[11px] text-neutral-400 dark:text-[#666672]">
                    Click status badge to update progress
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {about.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-neutral-400 dark:text-[#9A9AA6]">
                          {ms.quarter}
                        </span>
                        <button
                          type="button"
                          onClick={() => cycleMilestoneStatus(ms.id)}
                          title="Click to cycle milestone status"
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                            ms.status === 'Shipped'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                              : ms.status === 'In Progress'
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                              : 'bg-neutral-100 dark:bg-[#232329] text-neutral-500 dark:text-[#9A9AA6] border border-neutral-200 dark:border-[#27272E]'
                          }`}
                        >
                          {ms.status}
                        </button>
                      </div>
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        {ms.title}
                      </div>
                      <p className="text-[11px] leading-relaxed text-neutral-500 dark:text-[#9A9AA6]">
                        {ms.description}
                      </p>
                    </div>
                  ))}
                </div>

                {editingAbout && (
                  <div className="p-3 rounded-xl border border-dashed border-neutral-300 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#151518] space-y-2">
                    <div className="text-[11px] font-semibold text-neutral-500 dark:text-[#9A9AA6]">
                      Add Roadmap Milestone
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newMilestoneQuarter}
                        onChange={(e) => setNewMilestoneQuarter(e.target.value)}
                        placeholder="Phase 5 · Q1"
                        className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                      />
                      <input
                        type="text"
                        value={newMilestoneTitle}
                        onChange={(e) => setNewMilestoneTitle(e.target.value)}
                        placeholder="Milestone title"
                        className="sm:col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newMilestoneDesc}
                        onChange={(e) => setNewMilestoneDesc(e.target.value)}
                        placeholder="Short description..."
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                      />
                      <button
                        type="button"
                        onClick={handleAddMilestone}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Official Platform Projects */}
              <section className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-[#9A9AA6]">
                  Official Platform Projects
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {about.projects.map((proj) => (
                    <div
                      key={proj.id}
                      className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <FluentEmoji emoji={proj.icon} size={22} />
                        <span className="text-[10px] font-mono text-neutral-400 dark:text-[#9A9AA6]">
                          {proj.status}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        {proj.name}
                      </div>
                      <p className="text-[11px] leading-relaxed text-neutral-500 dark:text-[#9A9AA6]">
                        {proj.summary}
                      </p>
                    </div>
                  ))}
                </div>

                {editingAbout && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={newProjectIcon}
                      onChange={(e) => setNewProjectIcon(e.target.value)}
                      className="w-12 px-2 py-1.5 text-center text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113]"
                    />
                    <input
                      type="text"
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                      placeholder="Project name"
                      className="w-40 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <input
                      type="text"
                      value={newProjectSummary}
                      onChange={(e) => setNewProjectSummary(e.target.value)}
                      placeholder="One-line summary"
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <button
                      type="button"
                      onClick={handleAddProject}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Add Project
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Bottom Settings Tray Footer with Subtle About & Trajectory Info Icon */}
        <div className="px-6 py-3 border-t border-neutral-200 dark:border-[#27272E] bg-neutral-50/60 dark:bg-[#151518] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="About and Trajectory"
              title="About & Trajectory — Mission, Roadmap & Official Projects"
              onClick={() => setSettingsTab('about')}
              className={`p-1.5 rounded-lg transition-colors ${
                settingsTab === 'about'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329]'
              }`}
            >
              <Info className="w-4 h-4" />
            </button>
            <span className="text-xs text-neutral-400 dark:text-[#9A9AA6]">
              Local-first storage in IndexedDB · Zero mandatory backend
            </span>
          </div>
          {settingsTab === 'workspace' && (
            <button
              type="button"
              onClick={resetWorkspace}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Start Here
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
