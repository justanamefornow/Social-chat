import React, { useState } from 'react';
import { Play, Plus, Trash2, X, Zap } from 'lucide-react';
import {
  AutomationAction,
  AutomationTrigger,
  Database,
  DatabaseAutomation,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { InfoTooltip } from '../Tooltip';
import { uid } from '../../utils/id';

interface AutomationModalProps {
  db: Database;
  onClose: () => void;
}

export const AutomationModal: React.FC<AutomationModalProps> = ({ db, onClose }) => {
  const { state, saveDatabaseAutomation, deleteDatabaseAutomation, runActions } = useWorkspace();
  const [editing, setEditing] = useState<DatabaseAutomation | null>(null);

  const allDbs = Object.values(state.databases);

  const startNew = () => {
    const firstNonTitle = db.properties.find((p) => p.type !== 'title') || db.properties[0];
    setEditing({
      id: uid('auto'),
      name: 'New Automation',
      enabled: true,
      trigger: { type: 'property_edited', propertyId: firstNonTitle?.id || '', matchValue: '' },
      actions: [
        {
          id: uid('act'),
          type: 'edit_property',
          propertyId: firstNonTitle?.id || '',
          value: 'Complete',
        },
      ],
    });
  };

  const updateTriggerType = (t: AutomationTrigger['type']) => {
    if (!editing) return;
    const firstProp = db.properties.find((p) => p.type !== 'title') || db.properties[0];
    if (t === 'page_added') {
      setEditing({ ...editing, trigger: { type: 'page_added' } });
    } else if (t === 'property_edited') {
      setEditing({
        ...editing,
        trigger: { type: 'property_edited', propertyId: firstProp?.id || '', matchValue: '' },
      });
    } else {
      setEditing({
        ...editing,
        trigger: { type: 'recurring', intervalMinutes: 1440, lastRunAt: new Date().toISOString() },
      });
    }
  };

  const addAction = (type: 'edit_property' | 'add_page_to_db' | 'edit_pages_in_db' | 'define_variable') => {
    if (!editing) return;
    const firstProp = db.properties.find((p) => p.type !== 'title') || db.properties[0];
    let action: AutomationAction;
    if (type === 'edit_property') {
      action = { id: uid('act'), type: 'edit_property', propertyId: firstProp?.id || '', value: '' };
    } else if (type === 'add_page_to_db') {
      action = {
        id: uid('act'),
        type: 'add_page_to_db',
        databaseId: db.id,
        title: 'Automated Entry ({{today}})',
        propertyValues: {},
      };
    } else if (type === 'edit_pages_in_db') {
      action = {
        id: uid('act'),
        type: 'edit_pages_in_db',
        databaseId: db.id,
        targetPropertyId: firstProp?.id || '',
        newValue: '',
      };
    } else {
      action = {
        id: uid('act'),
        type: 'define_variable',
        variableName: 'label',
        mode: 'random_choice',
        expression: 'High, Normal, Low',
      };
    }
    setEditing({ ...editing, actions: [...editing.actions, action] });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-[#27272E]">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
              Automations — {db.name}
            </h3>
            <InfoTooltip text="Automations run automatically offline whenever a page is added, a property changes, or a recurring schedule interval elapses." />
          </div>
          <button
            type="button"
            aria-label="Close automations modal"
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {!editing ? (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                  {db.automations.length} automation rule(s) configured
                </p>
                <button
                  type="button"
                  onClick={startNew}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent)] text-white hover:opacity-90"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Automation
                </button>
              </div>

              {db.automations.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-neutral-200 dark:border-[#27272E] rounded-xl space-y-2">
                  <Zap className="w-6 h-6 text-neutral-300 dark:text-neutral-600 mx-auto" />
                  <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    No automations yet
                  </p>
                  <p className="text-xs text-neutral-400">
                    Chain triggers and actions to keep properties, checklists, and schedules synced automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {db.automations.map((auto) => (
                    <div
                      key={auto.id}
                      className="flex items-center justify-between p-3.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/60 dark:bg-[#1C1C20]/40"
                    >
                      <div className="min-w-0 flex-1 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-neutral-900 dark:text-[#ECECEF] truncate">
                            {auto.name}
                          </span>
                          <span className="text-[11px] text-neutral-400">
                            · {auto.trigger.type.replace('_', ' ')} · {auto.actions.length} step(s)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          title="Test run actions now"
                          onClick={() => runActions(auto.actions, { databaseId: db.id })}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                        >
                          <Play className="w-3 h-3" /> Run
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(auto)}
                          className="px-2 py-1 text-xs rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                        >
                          Edit
                        </button>
                        <input
                          type="checkbox"
                          aria-label={`Enable ${auto.name}`}
                          checked={auto.enabled}
                          onChange={(e) =>
                            saveDatabaseAutomation(db.id, { ...auto, enabled: e.target.checked })
                          }
                          className="accent-[var(--accent)] w-4 h-4"
                        />
                        <button
                          type="button"
                          aria-label={`Delete ${auto.name}`}
                          onClick={() => deleteDatabaseAutomation(db.id, auto.id)}
                          className="p-1 text-neutral-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                  Automation Name
                </label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>

              {/* Trigger Section */}
              <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/50 space-y-2.5">
                <div className="font-semibold text-neutral-800 dark:text-[#ECECEF] flex items-center">
                  When this happens (Trigger)
                  <InfoTooltip text="Choose what event triggers this automation: adding a page, editing a property, or a recurring time interval checked on load." />
                </div>
                <select
                  value={editing.trigger.type}
                  onChange={(e) => updateTriggerType(e.target.value as AutomationTrigger['type'])}
                  className="w-full px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                >
                  <option value="page_added">Page added to {db.name}</option>
                  <option value="property_edited">Property edited</option>
                  <option value="recurring">Recurring schedule</option>
                </select>

                {editing.trigger.type === 'property_edited' && (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={editing.trigger.propertyId}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          trigger: { ...editing.trigger, type: 'property_edited', propertyId: e.target.value },
                        })
                      }
                      className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    >
                      {db.properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editing.trigger.matchValue || ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          trigger: {
                            ...editing.trigger,
                            type: 'property_edited',
                            propertyId: editing.trigger.type === 'property_edited' ? editing.trigger.propertyId : '',
                            matchValue: e.target.value,
                          },
                        })
                      }
                      placeholder="Matches value (blank = any)"
                      className="px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </div>
                )}

                {editing.trigger.type === 'recurring' && (
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-500">Every</span>
                    <input
                      type="number"
                      min={1}
                      value={editing.trigger.intervalMinutes}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          trigger: {
                            type: 'recurring',
                            intervalMinutes: Math.max(1, Number(e.target.value) || 60),
                            lastRunAt: editing.trigger.type === 'recurring' ? editing.trigger.lastRunAt : undefined,
                          },
                        })
                      }
                      className="w-24 px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <span className="text-neutral-500">minutes (1440 = daily, 10080 = weekly)</span>
                  </div>
                )}
              </div>

              {/* Actions Section */}
              <div className="space-y-2">
                <div className="font-semibold text-neutral-800 dark:text-[#ECECEF]">
                  Do these actions ({editing.actions.length})
                </div>
                {editing.actions.map((act, idx) => (
                  <div
                    key={act.id}
                    className="p-3 rounded-lg border border-neutral-200 dark:border-[#27272E] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-neutral-700 dark:text-[#ECECEF]">
                        Step {idx + 1}: {act.type.replace(/_/g, ' ')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            actions: editing.actions.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-neutral-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {act.type === 'edit_property' && (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={act.propertyId}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, propertyId: e.target.value };
                            setEditing({ ...editing, actions: next });
                          }}
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        >
                          {db.properties.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={String(act.value ?? '')}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            const raw = e.target.value;
                            const parsed = raw === 'true' ? true : raw === 'false' ? false : raw;
                            next[idx] = { ...act, value: parsed };
                            setEditing({ ...editing, actions: next });
                          }}
                          placeholder="Value (e.g. true, Complete)"
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        />
                      </div>
                    )}

                    {act.type === 'add_page_to_db' && (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={act.databaseId}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, databaseId: e.target.value };
                            setEditing({ ...editing, actions: next });
                          }}
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        >
                          {allDbs.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={act.title}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, title: e.target.value };
                            setEditing({ ...editing, actions: next });
                          }}
                          placeholder="New page title"
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        />
                      </div>
                    )}

                    {act.type === 'edit_pages_in_db' && (
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={act.databaseId}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, databaseId: e.target.value };
                            setEditing({ ...editing, actions: next });
                          }}
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        >
                          {allDbs.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={act.targetPropertyId}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, targetPropertyId: e.target.value };
                            setEditing({ ...editing, actions: next });
                          }}
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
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
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, newValue: e.target.value };
                            setEditing({ ...editing, actions: next });
                          }}
                          placeholder="New value"
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        />
                      </div>
                    )}

                    {act.type === 'define_variable' && (
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={act.variableName}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, variableName: e.target.value };
                            setEditing({ ...editing, actions: next });
                          }}
                          placeholder="Var name"
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        />
                        <select
                          value={act.mode}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, mode: e.target.value as any };
                            setEditing({ ...editing, actions: next });
                          }}
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        >
                          <option value="random_choice">Random</option>
                          <option value="formula">Formula</option>
                        </select>
                        <input
                          type="text"
                          value={act.expression}
                          onChange={(e) => {
                            const next = [...editing.actions];
                            next[idx] = { ...act, expression: e.target.value };
                            setEditing({ ...editing, actions: next });
                          }}
                          placeholder="Expression / choices"
                          className="px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                        />
                      </div>
                    )}
                  </div>
                ))}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => addAction('edit_property')}
                    className="px-2.5 py-1 rounded border border-neutral-200 dark:border-[#27272E] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                  >
                    + Edit Property
                  </button>
                  <button
                    type="button"
                    onClick={() => addAction('add_page_to_db')}
                    className="px-2.5 py-1 rounded border border-neutral-200 dark:border-[#27272E] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                  >
                    + Add Page to DB
                  </button>
                  <button
                    type="button"
                    onClick={() => addAction('edit_pages_in_db')}
                    className="px-2.5 py-1 rounded border border-neutral-200 dark:border-[#27272E] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                  >
                    + Edit DB Pages
                  </button>
                  <button
                    type="button"
                    onClick={() => addAction('define_variable')}
                    className="px-2.5 py-1 rounded border border-neutral-200 dark:border-[#27272E] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                  >
                    + Define Variable
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-[#27272E]">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-3 py-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveDatabaseAutomation(db.id, editing);
                    setEditing(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white font-medium hover:opacity-90"
                >
                  Save Automation
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
