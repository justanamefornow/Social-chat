import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Sparkles, X } from 'lucide-react';
import { Database, DatabaseProperty } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  evaluateFormula,
  FORMULA_FUNCTION_DOCS,
  getFormulaCompletions,
  tokenizeFormula,
} from '../../engine/formulas';
import { InfoTooltip } from '../Tooltip';

interface FormulaEditorModalProps {
  db: Database;
  prop: DatabaseProperty;
  onClose: () => void;
}

export const FormulaEditorModal: React.FC<FormulaEditorModalProps> = ({
  db,
  prop,
  onClose,
}) => {
  const { state, updateDatabaseProperty } = useWorkspace();
  const [expression, setExpression] = useState(prop.formula?.expression || '');
  const [filterQuery, setFilterQuery] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const samplePage = useMemo(() => {
    return Object.values(state.pages).find((p) => p.databaseId === db.id && !p.isTrashed);
  }, [state.pages, db.id]);

  const preview = useMemo(() => {
    if (!samplePage) return null;
    return evaluateFormula(expression, samplePage, db, state);
  }, [expression, samplePage, db, state]);

  const tokens = useMemo(() => tokenizeFormula(expression, true), [expression]);
  const completions = useMemo(
    () => getFormulaCompletions(filterQuery, db, state),
    [filterQuery, db, state]
  );

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setExpression((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = expression.slice(0, start) + snippet + expression.slice(end);
    setExpression(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const tokenClass = (type: string) => {
    switch (type) {
      case 'function':
        return 'text-blue-600 dark:text-blue-400 font-medium';
      case 'string':
        return 'text-emerald-600 dark:text-emerald-400';
      case 'number':
        return 'text-amber-600 dark:text-amber-400';
      case 'boolean':
        return 'text-purple-600 dark:text-purple-400 font-medium';
      case 'operator':
        return 'text-rose-600 dark:text-rose-400';
      case 'identifier':
        return 'text-neutral-900 dark:text-[#ECECEF]';
      default:
        return 'text-neutral-500 dark:text-[#9A9AA6]';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-formula-editor="true">
      <div className="w-full max-w-3xl rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-[#27272E]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
              Formulas 2.0 Editor — {prop.name}
            </h3>
            <InfoTooltip text='Supports dot notation, let()/lets() variables, if()/ifs(), direct relational .filter()/.map(), style() formatting, and live Global Settings via var("Name").' />
          </div>
          <button
            type="button"
            aria-label="Close formula editor"
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Syntax-Highlighted Multi-Line Code Editor */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-[#9A9AA6]">
              <span>Expression</span>
              <span>Click any property or function below to insert</span>
            </div>

            <div className="relative rounded-lg border border-neutral-300 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] font-mono text-xs leading-relaxed overflow-hidden">
              {/* Highlighted preview backdrop */}
              <pre
                aria-hidden="true"
                className="p-3 min-h-[120px] whitespace-pre-wrap break-words pointer-events-none select-none"
              >
                {tokens.map((tok, idx) => (
                  <span key={idx} className={tokenClass(tok.type)}>
                    {tok.value}
                  </span>
                ))}
                {expression.endsWith('\n') ? '\n ' : ''}
              </pre>
              {/* Transparent interactive textarea overlay */}
              <textarea
                ref={textareaRef}
                aria-label="Formula expression"
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
                spellCheck={false}
                placeholder='e.g. prop("Tasks").filter(current.prop("Completed")).length()'
                className="absolute inset-0 w-full h-full p-3 bg-transparent text-transparent caret-neutral-900 dark:caret-neutral-100 resize-none focus:outline-none leading-relaxed font-mono text-xs"
              />
            </div>

            {/* Live Evaluation Preview & Error Diagnostics */}
            {preview && (
              <div
                className={`flex items-start gap-2 px-3 py-2 rounded-lg text-xs border ${
                  preview.type === 'error'
                    ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                    : 'bg-neutral-50 dark:bg-[#1C1C20] border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF]'
                }`}
              >
                {preview.type === 'error' ? (
                  <>
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Syntax / Runtime Error: </span>
                      <span>{preview.error}</span>
                      {preview.errorPos !== undefined && (
                        <span className="ml-1.5 font-mono opacity-75">(char {preview.errorPos})</span>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <span className="text-neutral-500 dark:text-[#9A9AA6]">
                        Live preview on &ldquo;{samplePage?.title}&rdquo;:{' '}
                      </span>
                      <span className="font-mono font-medium text-neutral-900 dark:text-[#ECECEF]">
                        {preview.display || '(empty)'}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Autocomplete Palette */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Properties, Variables & Functions
                </span>
                <input
                  type="text"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="Filter..."
                  className="px-2 py-0.5 text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-800 dark:text-[#ECECEF] w-32 focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="max-h-52 overflow-y-auto border border-neutral-200 dark:border-[#27272E] rounded-lg divide-y divide-neutral-100 dark:divide-neutral-800/80">
                {completions.map((c) => (
                  <button
                    key={`${c.kind}_${c.label}`}
                    type="button"
                    onClick={() => insertSnippet(c.insertText)}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-left hover:bg-neutral-50 dark:hover:bg-[#232329]/60 transition-colors"
                  >
                    <span className="text-xs font-mono font-medium text-neutral-900 dark:text-[#ECECEF]">
                      {c.label}
                    </span>
                    <span className="text-[11px] text-neutral-400 truncate ml-2">{c.detail}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Formulas 2.0 Quick Reference
              </span>
              <div className="max-h-52 overflow-y-auto border border-neutral-200 dark:border-[#27272E] rounded-lg p-2.5 space-y-2.5 text-xs">
                {FORMULA_FUNCTION_DOCS.slice(0, 8).map((doc) => (
                  <div key={doc.name} className="space-y-0.5">
                    <div className="flex items-center justify-between">
                      <code className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                        {doc.signature}
                      </code>
                      <button
                        type="button"
                        onClick={() => setExpression(doc.example)}
                        className="text-[11px] text-neutral-400 hover:text-[var(--accent)]"
                      >
                        Try
                      </button>
                    </div>
                    <p className="text-neutral-500 dark:text-[#9A9AA6] text-[11px]">
                      {doc.description}
                    </p>
                  </div>
                ))}
              </div>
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
              updateDatabaseProperty(db.id, prop.id, (p) => ({
                ...p,
                formula: { expression },
              }));
              onClose();
            }}
            className="px-4 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent)] text-white hover:opacity-90"
          >
            Save Formula
          </button>
        </div>
      </div>
    </div>
  );
};
