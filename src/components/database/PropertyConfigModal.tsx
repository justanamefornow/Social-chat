import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  BLOCK_COLORS,
  Database,
  DatabaseProperty,
  NumberFormat,
  PropertyType,
  RollupAggregation,
  SelectOption,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { InfoTooltip } from '../Tooltip';
import { uid } from '../../utils/id';

const PROPERTY_TYPES: { type: PropertyType; label: string }[] = [
  { type: 'text', label: 'Text' },
  { type: 'number', label: 'Number' },
  { type: 'select', label: 'Select' },
  { type: 'multi_select', label: 'Multi-Select' },
  { type: 'status', label: 'Status' },
  { type: 'date', label: 'Date' },
  { type: 'person', label: 'Person' },
  { type: 'files', label: 'Files & Media' },
  { type: 'checkbox', label: 'Checkbox' },
  { type: 'url', label: 'URL' },
  { type: 'email', label: 'Email' },
  { type: 'phone', label: 'Phone' },
  { type: 'formula', label: 'Formula 2.0' },
  { type: 'relation', label: 'Relation' },
  { type: 'rollup', label: 'Rollup' },
  { type: 'created_time', label: 'Created Time' },
  { type: 'created_by', label: 'Created By' },
  { type: 'last_edited_time', label: 'Last Edited Time' },
  { type: 'last_edited_by', label: 'Last Edited By' },
  { type: 'unique_id', label: 'Unique ID' },
  { type: 'button', label: 'Button' },
];

const ROLLUP_AGGREGATIONS: { id: RollupAggregation; label: string }[] = [
  { id: 'show_original', label: 'Show original' },
  { id: 'show_unique', label: 'Show unique' },
  { id: 'count_all', label: 'Count all' },
  { id: 'count_values', label: 'Count values' },
  { id: 'count_empty', label: 'Count empty' },
  { id: 'count_checked', label: 'Count checked' },
  { id: 'percent_checked', label: 'Percent checked' },
  { id: 'sum', label: 'Sum' },
  { id: 'average', label: 'Average' },
  { id: 'min', label: 'Min' },
  { id: 'max', label: 'Max' },
  { id: 'earliest_date', label: 'Earliest date' },
  { id: 'latest_date', label: 'Latest date' },
];

interface PropertyConfigModalProps {
  db: Database;
  existingProp?: DatabaseProperty;
  onClose: () => void;
  onOpenFormula?: (prop: DatabaseProperty) => void;
}

export const PropertyConfigModal: React.FC<PropertyConfigModalProps> = ({
  db,
  existingProp,
  onClose,
  onOpenFormula,
}) => {
  const { state, addDatabaseProperty, updateDatabaseProperty, deleteDatabaseProperty } =
    useWorkspace();

  const [name, setName] = useState(existingProp?.name || '');
  const [type, setType] = useState<PropertyType>(existingProp?.type || 'text');
  const [numberFormat, setNumberFormat] = useState<NumberFormat>(
    existingProp?.numberFormat || 'plain'
  );
  const [currencySymbol, setCurrencySymbol] = useState(existingProp?.currencySymbol || '$');
  const [progressMax, setProgressMax] = useState(existingProp?.progressMax || 100);
  const [uniquePrefix, setUniquePrefix] = useState(existingProp?.uniqueIdPrefix || 'ITEM');
  const [options, setOptions] = useState<SelectOption[]>(
    existingProp?.options || [
      { id: uid('opt'), name: 'Option 1', color: 'blue' },
      { id: uid('opt'), name: 'Option 2', color: 'green' },
    ]
  );

  const allDbs = Object.values(state.databases);
  const relationProps = db.properties.filter((p) => p.type === 'relation');

  const [targetDatabaseId, setTargetDatabaseId] = useState(
    existingProp?.relation?.targetDatabaseId || allDbs[0]?.id || db.id
  );
  const [twoWay, setTwoWay] = useState(existingProp?.relation?.twoWay ?? true);
  const [relLimit, setRelLimit] = useState<'unlimited' | 'single'>(
    existingProp?.relation?.limit || 'unlimited'
  );

  const [rollupRelationId, setRollupRelationId] = useState(
    existingProp?.rollup?.relationPropertyId || relationProps[0]?.id || ''
  );
  const selectedRelProp = db.properties.find((p) => p.id === rollupRelationId);
  const rollupTargetDb = selectedRelProp?.relation
    ? state.databases[selectedRelProp.relation.targetDatabaseId]
    : undefined;
  const [rollupTargetPropId, setRollupTargetPropId] = useState(
    existingProp?.rollup?.targetPropertyId || rollupTargetDb?.properties[0]?.id || ''
  );
  const [rollupAgg, setRollupAgg] = useState<RollupAggregation>(
    existingProp?.rollup?.aggregation || 'count_all'
  );

  const [formulaExpr, setFormulaExpr] = useState(existingProp?.formula?.expression || 'prop("Name")');
  const [buttonLabel, setButtonLabel] = useState(existingProp?.button?.label || 'Complete');
  const [buttonTargetPropId, setButtonTargetPropId] = useState(
    existingProp?.button?.actions?.[0]?.type === 'edit_property'
      ? existingProp.button.actions[0].propertyId
      : db.properties.find((p) => p.type !== 'title')?.id || ''
  );
  const [buttonNewVal, setButtonNewVal] = useState(
    existingProp?.button?.actions?.[0]?.type === 'edit_property'
      ? String(existingProp.button.actions[0].value ?? '')
      : 'Complete'
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const payload: Omit<DatabaseProperty, 'id'> = {
      name: trimmedName,
      type,
      width: existingProp?.width || 150,
    };

    if (type === 'number') {
      payload.numberFormat = numberFormat;
      payload.currencySymbol = currencySymbol;
      payload.progressMax = progressMax;
    } else if (type === 'select' || type === 'multi_select' || type === 'status') {
      payload.options = options.filter((o) => o.name.trim());
    } else if (type === 'unique_id') {
      payload.uniqueIdPrefix = uniquePrefix || 'ID';
    } else if (type === 'relation') {
      payload.relation = {
        targetDatabaseId,
        twoWay,
        syncedPropertyId: existingProp?.relation?.syncedPropertyId,
        limit: relLimit,
      };
    } else if (type === 'rollup') {
      payload.rollup = {
        relationPropertyId: rollupRelationId,
        targetPropertyId: rollupTargetPropId || rollupTargetDb?.properties[0]?.id || '',
        aggregation: rollupAgg,
      };
    } else if (type === 'formula') {
      payload.formula = { expression: formulaExpr };
    } else if (type === 'button') {
      payload.button = {
        label: buttonLabel || 'Run',
        actions: buttonTargetPropId
          ? [{ id: uid('act'), type: 'edit_property', propertyId: buttonTargetPropId, value: buttonNewVal }]
          : [],
      };
    }

    if (existingProp) {
      updateDatabaseProperty(db.id, existingProp.id, (p) => ({ ...p, ...payload }));
    } else {
      addDatabaseProperty(db.id, payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-[#27272E]">
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
            {existingProp ? `Edit Property: ${existingProp.name}` : 'New Property'}
          </h3>
          <button
            type="button"
            aria-label="Close property modal"
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div>
            <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
              Property Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priority, Linked Tasks, Total Budget"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          {existingProp?.type !== 'title' && (
            <div>
              <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                Property Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as PropertyType)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
              >
                {PROPERTY_TYPES.map((pt) => (
                  <option key={pt.type} value={pt.type}>
                    {pt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {type === 'number' && (
            <div className="space-y-3 p-3 rounded-lg bg-neutral-50 dark:bg-[#1C1C20]/60 border border-neutral-200 dark:border-[#27272E]">
              <div>
                <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                  Number Format
                </label>
                <select
                  value={numberFormat}
                  onChange={(e) => setNumberFormat(e.target.value as NumberFormat)}
                  className="w-full px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                >
                  <option value="plain">Plain Number</option>
                  <option value="currency">Currency</option>
                  <option value="percent">Percent (%)</option>
                  <option value="bar">Progress Bar</option>
                  <option value="ring">Progress Ring</option>
                </select>
              </div>
              {numberFormat === 'currency' && (
                <div>
                  <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                    Currency Symbol
                  </label>
                  <input
                    type="text"
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="w-24 px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                  />
                </div>
              )}
              {(numberFormat === 'bar' || numberFormat === 'ring') && (
                <div>
                  <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                    Divide By (Max Value)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={progressMax}
                    onChange={(e) => setProgressMax(Number(e.target.value) || 100)}
                    className="w-28 px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                  />
                </div>
              )}
            </div>
          )}

          {(type === 'select' || type === 'multi_select' || type === 'status') && (
            <div className="space-y-2 p-3 rounded-lg bg-neutral-50 dark:bg-[#1C1C20]/60 border border-neutral-200 dark:border-[#27272E]">
              <div className="flex items-center justify-between">
                <span className="font-medium text-neutral-700 dark:text-neutral-300">Options</span>
                <button
                  type="button"
                  onClick={() =>
                    setOptions((prev) => [
                      ...prev,
                      { id: uid('opt'), name: `Option ${prev.length + 1}`, color: 'gray' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                >
                  <Plus className="w-3 h-3" /> Add option
                </button>
              </div>
              <div className="space-y-1.5">
                {options.map((opt, idx) => (
                  <div key={opt.id} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={opt.name}
                      onChange={(e) =>
                        setOptions((prev) =>
                          prev.map((o, i) => (i === idx ? { ...o, name: e.target.value } : o))
                        )
                      }
                      className="flex-1 px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <select
                      value={opt.color}
                      onChange={(e) =>
                        setOptions((prev) =>
                          prev.map((o, i) => (i === idx ? { ...o, color: e.target.value as any } : o))
                        )
                      }
                      className="px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    >
                      {BLOCK_COLORS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label={`Remove option ${opt.name}`}
                      onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-neutral-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {type === 'relation' && (
            <div className="space-y-3 p-3 rounded-lg bg-neutral-50 dark:bg-[#1C1C20]/60 border border-neutral-200 dark:border-[#27272E]">
              <div>
                <label className="flex items-center font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Related Database
                  <InfoTooltip text="Pick another database to link items to, or select this same database to build Parent / Sub-Item hierarchies." />
                </label>
                <select
                  value={targetDatabaseId}
                  onChange={(e) => setTargetDatabaseId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                >
                  {allDbs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.icon} {d.name} {d.id === db.id ? '(Self-Relation)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center text-neutral-700 dark:text-neutral-300">
                  Two-way bidirectional link
                  <InfoTooltip text="Automatically creates a synced back-relation property on the target database so edits stay mirrored on both sides." />
                </span>
                <input
                  type="checkbox"
                  checked={twoWay}
                  onChange={(e) => setTwoWay(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
              </label>
              <div>
                <label className="flex items-center font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Item Limit
                  <InfoTooltip text="Restrict each item to link at most 1 target page (e.g., 1 Parent Project) or allow unlimited links." />
                </label>
                <select
                  value={relLimit}
                  onChange={(e) => setRelLimit(e.target.value as 'unlimited' | 'single')}
                  className="w-full px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                >
                  <option value="unlimited">No limit</option>
                  <option value="single">Limit to 1 page</option>
                </select>
              </div>
            </div>
          )}

          {type === 'rollup' && (
            <div className="space-y-3 p-3 rounded-lg bg-neutral-50 dark:bg-[#1C1C20]/60 border border-neutral-200 dark:border-[#27272E]">
              {relationProps.length === 0 ? (
                <p className="text-amber-600 dark:text-amber-400">
                  Add a Relation property to this database first to pull data into a Rollup.
                </p>
              ) : (
                <>
                  <div>
                    <label className="flex items-center font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Relation Property
                      <InfoTooltip text="Choose which Relation link this Rollup reads related items from." />
                    </label>
                    <select
                      value={rollupRelationId}
                      onChange={(e) => setRollupRelationId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    >
                      {relationProps.map((rp) => (
                        <option key={rp.id} value={rp.id}>
                          {rp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="flex items-center font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Target Property
                      <InfoTooltip text="Select the property from the linked database to aggregate." />
                    </label>
                    <select
                      value={rollupTargetPropId}
                      onChange={(e) => setRollupTargetPropId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    >
                      {(rollupTargetDb?.properties || []).map((tp) => (
                        <option key={tp.id} value={tp.id}>
                          {tp.name} ({tp.type})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="flex items-center font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      Calculate (Aggregation)
                      <InfoTooltip text="Determines how values from all linked items are combined (e.g., Percent checked, Sum, Average, Earliest/Latest date)." />
                    </label>
                    <select
                      value={rollupAgg}
                      onChange={(e) => setRollupAgg(e.target.value as RollupAggregation)}
                      className="w-full px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                    >
                      {ROLLUP_AGGREGATIONS.map((agg) => (
                        <option key={agg.id} value={agg.id}>
                          {agg.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          )}

          {type === 'formula' && (
            <div className="space-y-2 p-3 rounded-lg bg-neutral-50 dark:bg-[#1C1C20]/60 border border-neutral-200 dark:border-[#27272E]">
              <div className="flex items-center justify-between">
                <span className="flex items-center font-medium text-neutral-700 dark:text-neutral-300">
                  Formula Expression
                  <InfoTooltip text="Write a Formulas 2.0 expression or open the full multi-line syntax-highlighted editor." />
                </span>
                {existingProp && onOpenFormula && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFormula(existingProp);
                    }}
                    className="text-[var(--accent)] hover:underline font-medium"
                  >
                    Open Full Editor
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={formulaExpr}
                onChange={(e) => setFormulaExpr(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>
          )}

          {type === 'unique_id' && (
            <div>
              <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                ID Prefix (e.g. TSK, PRJ)
              </label>
              <input
                type="text"
                value={uniquePrefix}
                onChange={(e) => setUniquePrefix(e.target.value.toUpperCase())}
                className="w-32 px-2.5 py-1.5 font-mono rounded border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>
          )}

          {type === 'button' && (
            <div className="space-y-2.5 p-3 rounded-lg bg-neutral-50 dark:bg-[#1C1C20]/60 border border-neutral-200 dark:border-[#27272E]">
              <div>
                <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                  Button Label
                </label>
                <input
                  type="text"
                  value={buttonLabel}
                  onChange={(e) => setButtonLabel(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                    Set Property
                  </label>
                  <select
                    value={buttonTargetPropId}
                    onChange={(e) => setButtonTargetPropId(e.target.value)}
                    className="w-full px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                  >
                    {db.properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                    To Value
                  </label>
                  <input
                    type="text"
                    value={buttonNewVal}
                    onChange={(e) => setButtonNewVal(e.target.value)}
                    className="w-full px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-200 dark:border-[#27272E] bg-neutral-50/60 dark:bg-[#1C1C20]/40">
          {existingProp && existingProp.type !== 'title' ? (
            <button
              type="button"
              onClick={() => {
                deleteDatabaseProperty(db.id, existingProp.id);
                onClose();
              }}
              className="text-xs text-red-600 dark:text-red-400 hover:underline"
            >
              Delete property
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent)] text-white hover:opacity-90"
            >
              {existingProp ? 'Save Changes' : 'Add Property'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
