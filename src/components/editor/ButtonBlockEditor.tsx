import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { AutomationAction, Block } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { uid } from '../../utils/id';

interface ButtonBlockEditorProps {
  block: Block;
  onSave: (label: string, icon: string, actions: AutomationAction[]) => void;
  onClose: () => void;
}

export const ButtonBlockEditor: React.FC<ButtonBlockEditorProps> = ({
  block,
  onSave,
  onClose,
}) => {
  const { state } = useWorkspace();
  const [label, setLabel] = useState(block.properties.buttonLabel || 'Run Action');
  const [icon, setIcon] = useState(block.properties.buttonIcon || '⚡');
  const [actions, setActions] = useState<AutomationAction[]>(block.properties.buttonActions || []);

  const databases = Object.values(state.databases);
  const pages = Object.values(state.pages).filter((p) => !p.isTrashed && !p.databaseId);

  const addAction = (type: AutomationAction['type']) => {
    const firstDb = databases[0];
    const id = uid('act');
    if (type === 'insert_blocks') {
      setActions((prev) => [
        ...prev,
        {
          id,
          type: 'insert_blocks',
          blocks: [
            { id: uid('blk'), type: 'todo', parentId: null, content: 'New item ({{today}})', properties: { checked: false }, children: [] },
          ],
        },
      ]);
    } else if (type === 'add_page_to_db') {
      setActions((prev) => [
        ...prev,
        {
          id,
          type: 'add_page_to_db',
          databaseId: firstDb?.id || '',
          title: 'New Entry — {{today}}',
          propertyValues: {},
        },
      ]);
    } else if (type === 'edit_pages_in_db') {
      const targetProp = firstDb?.properties.find((p) => p.type !== 'title');
      setActions((prev) => [
        ...prev,
        {
          id,
          type: 'edit_pages_in_db',
          databaseId: firstDb?.id || '',
          targetPropertyId: targetProp?.id || '',
          newValue: 'Complete',
        },
      ]);
    } else if (type === 'define_variable') {
      setActions((prev) => [
        ...prev,
        {
          id,
          type: 'define_variable',
          variableName: 'pick',
          mode: 'random_choice',
          expression: 'Focus, Research, Review',
        },
      ]);
    } else if (type === 'open_page') {
      setActions((prev) => [
        ...prev,
        { id, type: 'open_page', pageId: pages[0]?.id || '', url: '' },
      ]);
    } else if (type === 'show_confirmation') {
      setActions((prev) => [
        ...prev,
        { id, type: 'show_confirmation', message: 'Are you sure you want to continue?' },
      ]);
    }
  };

  const updateAction = (idx: number, next: AutomationAction) => {
    setActions((prev) => prev.map((a, i) => (i === idx ? next : a)));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-xl rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-[#27272E]">
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
            Configure Button Block
          </h3>
          <button
            type="button"
            aria-label="Close button configuration"
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Icon</label>
              <input
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>
            <div className="col-span-3">
              <label className="block text-xs font-medium text-neutral-500 mb-1">Button Label</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Action Steps ({actions.length})
              </span>
            </div>

            <div className="space-y-2.5">
              {actions.map((act, idx) => (
                <div
                  key={act.id}
                  className="p-3 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/50 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-800 dark:text-[#ECECEF]">
                      Step {idx + 1}: {act.type.replace(/_/g, ' ')}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove step ${idx + 1}`}
                      onClick={() => setActions((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-neutral-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {act.type === 'insert_blocks' && (
                    <input
                      type="text"
                      value={act.blocks[0]?.content || ''}
                      onChange={(e) =>
                        updateAction(idx, {
                          ...act,
                          blocks: [
                            {
                              ...(act.blocks[0] || { id: uid('blk'), type: 'todo', parentId: null, properties: { checked: false }, children: [] }),
                              content: e.target.value,
                            },
                          ],
                        })
                      }
                      placeholder="Block text to insert (supports {{today}}, {{varName}})"
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  )}

                  {act.type === 'add_page_to_db' && (
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={act.databaseId}
                        onChange={(e) => updateAction(idx, { ...act, databaseId: e.target.value })}
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      >
                        {databases.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={act.title}
                        onChange={(e) => updateAction(idx, { ...act, title: e.target.value })}
                        placeholder="New item title"
                        className="px-2.5 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      />
                    </div>
                  )}

                  {act.type === 'edit_pages_in_db' && (
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={act.databaseId}
                        onChange={(e) => updateAction(idx, { ...act, databaseId: e.target.value })}
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      >
                        {databases.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={act.targetPropertyId}
                        onChange={(e) => updateAction(idx, { ...act, targetPropertyId: e.target.value })}
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      >
                        {(state.databases[act.databaseId]?.properties || []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={String(act.newValue ?? '')}
                        onChange={(e) => updateAction(idx, { ...act, newValue: e.target.value })}
                        placeholder="New value"
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      />
                    </div>
                  )}

                  {act.type === 'define_variable' && (
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={act.variableName}
                        onChange={(e) => updateAction(idx, { ...act, variableName: e.target.value })}
                        placeholder="Variable name"
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      />
                      <select
                        value={act.mode}
                        onChange={(e) =>
                          updateAction(idx, { ...act, mode: e.target.value as 'formula' | 'random_choice' })
                        }
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      >
                        <option value="random_choice">Random picker</option>
                        <option value="formula">Formula 2.0</option>
                      </select>
                      <input
                        type="text"
                        value={act.expression}
                        onChange={(e) => updateAction(idx, { ...act, expression: e.target.value })}
                        placeholder="Comma choices or formula"
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      />
                    </div>
                  )}

                  {act.type === 'open_page' && (
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={act.pageId || ''}
                        onChange={(e) => updateAction(idx, { ...act, pageId: e.target.value })}
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      >
                        <option value="">Open external URL...</option>
                        <option value="__last_created__">Open newly created item</option>
                        {pages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                      <input
                        type="url"
                        value={act.url || ''}
                        onChange={(e) => updateAction(idx, { ...act, url: e.target.value })}
                        placeholder="https://..."
                        className="px-2 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                      />
                    </div>
                  )}

                  {act.type === 'show_confirmation' && (
                    <input
                      type="text"
                      value={act.message}
                      onChange={(e) => updateAction(idx, { ...act, message: e.target.value })}
                      placeholder="Confirmation dialog message"
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 mt-3">
              {[
                { type: 'insert_blocks', label: '+ Insert Blocks' },
                { type: 'add_page_to_db', label: '+ Add DB Page' },
                { type: 'edit_pages_in_db', label: '+ Edit DB Pages' },
                { type: 'define_variable', label: '+ Define Variable' },
                { type: 'open_page', label: '+ Open Page/URL' },
                { type: 'show_confirmation', label: '+ Confirmation' },
              ].map((btn) => (
                <button
                  key={btn.type}
                  type="button"
                  onClick={() => addAction(btn.type as AutomationAction['type'])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  <Plus className="w-3 h-3" />
                  {btn.label.slice(2)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-neutral-200 dark:border-[#27272E] bg-neutral-50/60 dark:bg-[#1C1C20]/40">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(label, icon, actions);
              onClose();
            }}
            className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent)] text-white hover:opacity-90"
          >
            Save Button
          </button>
        </div>
      </div>
    </div>
  );
};
