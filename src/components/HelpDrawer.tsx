import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Keyboard, Search, Sparkles, X } from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext';

const SHORTCUTS = [
  { group: 'Markdown Auto-Triggers', keys: '#  /  ##  /  ###  /  ####', action: 'Turn line into Headings 1–4' },
  { group: 'Markdown Auto-Triggers', keys: '-  /  *  /  +  then Space', action: 'Create Bulleted List' },
  { group: 'Markdown Auto-Triggers', keys: '1.  /  a.  /  i.  then Space', action: 'Create Numbered List' },
  { group: 'Markdown Auto-Triggers', keys: '[] then Space', action: 'Create To-Do Checkbox' },
  { group: 'Markdown Auto-Triggers', keys: '> then Space', action: 'Create Toggle List' },
  { group: 'Markdown Auto-Triggers', keys: '" then Space', action: 'Create Quote Block' },
  { group: 'Markdown Auto-Triggers', keys: '---', action: 'Insert Horizontal Divider' },
  { group: 'Markdown Auto-Triggers', keys: '```', action: 'Create Code Block' },
  { group: 'Markdown Auto-Triggers', keys: '**bold**  *italic*  `code`  ~strike~', action: 'Inline Markdown formatting while typing' },
  { group: 'Text & Block Editing', keys: '/', action: 'Open searchable Slash Command Menu' },
  { group: 'Text & Block Editing', keys: 'Cmd/Ctrl + B / I / U', action: 'Bold, Italic, Underline selection' },
  { group: 'Text & Block Editing', keys: 'Cmd/Ctrl + Shift + S', action: 'Strikethrough selection' },
  { group: 'Text & Block Editing', keys: 'Cmd/Ctrl + E / Shift + E', action: 'Inline Code / Inline Equation' },
  { group: 'Text & Block Editing', keys: 'Paste URL over selection', action: 'Turn selected text into clickable link' },
  { group: 'Text & Block Editing', keys: 'Cmd/Ctrl + Shift + H', action: 'Apply last used highlight color to block' },
  { group: 'Text & Block Editing', keys: 'Tab / Shift + Tab', action: 'Indent / Outdent and nest block' },
  { group: 'Text & Block Editing', keys: 'Cmd/Ctrl + Alt/Shift + 1–9', action: 'Convert block (H1–H3, To-do, Bullet, Number, Toggle, Code, Page)' },
  { group: 'Text & Block Editing', keys: 'Cmd/Ctrl + D', action: 'Duplicate current block' },
  { group: 'Text & Block Editing', keys: 'Cmd/Ctrl + /', action: 'Open Block Action Menu' },
  { group: 'Text & Block Editing', keys: 'Esc  then  Cmd/Ctrl + Shift + ↑/↓', action: 'Select block & move up/down' },
  { group: 'Text & Block Editing', keys: 'Cmd/Ctrl + Option + T', action: 'Expand or collapse all toggles on page' },
  { group: 'Text & Block Editing', keys: 'Alt/Option + Drag ⋮⋮', action: 'Duplicate block while dragging' },
  { group: 'Navigation & Workspace', keys: 'Cmd/Ctrl + K  or  P', action: 'Open Quick Find fuzzy search' },
  { group: 'Navigation & Workspace', keys: 'Cmd/Ctrl + \\', action: 'Collapse or expand left sidebar' },
  { group: 'Navigation & Workspace', keys: 'Cmd/Ctrl + Shift + L', action: 'Toggle Light / Dark Mode' },
  { group: 'Navigation & Workspace', keys: 'Cmd/Ctrl + N', action: 'Create new top-level page' },
  { group: 'Navigation & Workspace', keys: 'Cmd/Ctrl + [  /  ]', action: 'Navigate Back / Forward in history' },
  { group: 'Navigation & Workspace', keys: 'Cmd/Ctrl + Shift + U', action: 'Go up one page level' },
  { group: 'Navigation & Workspace', keys: 'Cmd/Ctrl + J', action: 'Next database item in Peek View' },
  { group: 'Navigation & Workspace', keys: 'Cmd/Ctrl + Z  /  Shift + Z', action: 'Full Undo / Redo history stack' },
];

const FORMULA_EXAMPLES = [
  {
    title: 'Direct Relational Filter & Count',
    description: 'Count completed linked tasks without needing a separate Rollup property.',
    code: 'prop("Tasks").filter(current.prop("Completed")).length()',
  },
  {
    title: 'Relational Map & Sum',
    description: 'Sum the Effort score across all tasks linked to a project.',
    code: 'prop("Tasks").map(current.prop("Effort")).sum()',
  },
  {
    title: 'Multi-Variable Progress Badge (lets + ifs + style)',
    description: 'Compute percentage completion and output a color-coded bold badge.',
    code: 'lets(total, prop("Tasks").length(), done, prop("Tasks").filter(current.prop("Completed")).length(), pct, if(total == 0, 0, round(done / total * 100)), ifs(pct == 100, style("Done ✓", "bold", "green", "green_background"), pct >= 50, style(pct + "% On Track", "blue", "blue_background"), style(pct + "% Focus", "orange", "orange_background")))',
  },
  {
    title: 'Live Global Settings Variable',
    description: 'Reference a global multiplier configured inside the Settings Console.',
    code: 'round(prop("Effort") * var("Difficulty Multiplier"), 1)',
  },
  {
    title: 'Days Until Due Date',
    description: 'Calculate days remaining between a Date property and today().',
    code: 'let(days, dateBetween(prop("Due Date"), today(), "days"), if(days < 0, style(abs(days) + "d overdue", "bold", "red"), days + "d left"))',
  },
];

const CONCEPTS = [
  {
    title: 'Atomic Blocks & Multi-Column Layouts',
    body: 'Every paragraph, list, code snippet, and callout is an independent block. Hover any block to reveal + (insert) and ⋮⋮ (drag). Drag ⋮⋮ to the left or right edge of another block to automatically create resizable side-by-side columns.',
  },
  {
    title: 'Relations, Sub-Items & Rollups',
    body: 'Connect any two databases with two-way Relations (or connect a database to itself for Parent / Sub-Item hierarchies). Then add a Rollup property to aggregate linked values (Percent Checked, Sum, Average, Earliest/Latest Date).',
  },
  {
    title: 'Linked Database Views',
    body: 'Use /Linked Database View inside any page to embed a filtered Board, Calendar, Timeline, Chart, or Table pointing at the same underlying records—changes stay 100% synced everywhere.',
  },
  {
    title: 'Buttons & Offline Automations',
    body: 'Insert inline Button blocks or configure Database Automations (⚡) to chain actions: define random/formula variables, create database entries, bulk-update properties, or trigger confirmation dialogs.',
  },
  {
    title: 'Zero-Server Offline Export',
    body: 'Your workspace auto-saves to browser IndexedDB. Click Export / Save in the top bar to download a single self-contained [Start Here].html file or a portable Markdown + YAML frontmatter .zip bundle.',
  },
];

export const HelpDrawer: React.FC = () => {
  const { helpOpen, setHelpOpen, showToast } = useWorkspace();
  const [tab, setTab] = useState<'shortcuts' | 'formulas' | 'concepts'>('shortcuts');
  const [search, setSearch] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const filteredShortcuts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SHORTCUTS;
    return SHORTCUTS.filter(
      (s) =>
        s.action.toLowerCase().includes(q) ||
        s.keys.toLowerCase().includes(q) ||
        s.group.toLowerCase().includes(q)
    );
  }, [search]);

  if (!helpOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35"
      onClick={() => setHelpOpen(false)}
    >
      <aside
        role="dialog"
        aria-label="Help and Shortcuts Drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-white dark:bg-[#18181C] border-l border-neutral-200 dark:border-[#27272E] shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 dark:border-[#27272E]">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
            Help & Shortcuts
          </h2>
          <button
            type="button"
            aria-label="Close help drawer"
            onClick={() => setHelpOpen(false)}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-neutral-200 dark:border-[#27272E]">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-[#1C1C20] text-xs">
            <button
              type="button"
              onClick={() => setTab('shortcuts')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition-colors ${
                tab === 'shortcuts'
                  ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-500 dark:text-[#9A9AA6]'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Shortcuts
            </button>
            <button
              type="button"
              onClick={() => setTab('formulas')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition-colors ${
                tab === 'formulas'
                  ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-500 dark:text-[#9A9AA6]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Formulas 2.0
            </button>
            <button
              type="button"
              onClick={() => setTab('concepts')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition-colors ${
                tab === 'concepts'
                  ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-500 dark:text-[#9A9AA6]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Concepts
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'shortcuts' && (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter shortcuts by action or key..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              {(['Markdown Auto-Triggers', 'Text & Block Editing', 'Navigation & Workspace'] as const).map(
                (group) => {
                  const rows = filteredShortcuts.filter((s) => s.group === group);
                  if (rows.length === 0) return null;
                  return (
                    <div key={group} className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6]">
                        {group}
                      </h3>
                      <div className="border border-neutral-200 dark:border-[#27272E] rounded-xl divide-y divide-neutral-100 dark:divide-neutral-800/80">
                        {rows.map((row) => (
                          <div
                            key={row.action}
                            className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                          >
                            <span className="text-neutral-700 dark:text-[#ECECEF]">{row.action}</span>
                            <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] text-neutral-700 dark:text-neutral-300 whitespace-nowrap shrink-0">
                              {row.keys}
                            </kbd>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }
              )}
            </>
          )}

          {tab === 'formulas' && (
            <div className="space-y-3">
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] leading-relaxed">
                Copy any Formulas 2.0 snippet below and paste it into any Formula property editor.
              </p>
              {FORMULA_EXAMPLES.map((ex, idx) => (
                <div
                  key={ex.title}
                  className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/60 dark:bg-[#1C1C20]/40 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        {ex.title}
                      </h4>
                      <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                        {ex.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(ex.code).catch(() => {});
                        setCopiedIdx(idx);
                        showToast('Formula copied');
                        setTimeout(() => setCopiedIdx(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#232329] text-neutral-700 dark:text-[#ECECEF] hover:border-[var(--accent)] shrink-0"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-2.5 rounded-lg bg-white dark:bg-[#111113] border border-neutral-200/80 dark:border-[#27272E] font-mono text-[11px] text-neutral-800 dark:text-[#ECECEF] overflow-x-auto whitespace-pre-wrap">
                    {ex.code}
                  </pre>
                </div>
              ))}
            </div>
          )}

          {tab === 'concepts' && (
            <div className="space-y-3">
              {CONCEPTS.map((c) => (
                <div
                  key={c.title}
                  className="p-4 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20]/40 space-y-1.5"
                >
                  <h4 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    {c.title}
                  </h4>
                  <p className="text-xs text-neutral-600 dark:text-[#9A9AA6] leading-relaxed">
                    {c.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
